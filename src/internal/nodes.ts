import type {
    SetState,
    StateUpdater,
    VoidCallback
} from "barrex/core";
import {
    disposeSymbol,
    getNodeSymbol,
    notifierSymbol,
    subscribeSymbol
} from "@/internal/symbols";
import {
    isArray,
    isChildNode,
    isFunction,
    isNotifier,
    isObject,
    shallowCopy
} from "@/internal/utils/helpers";
import { batchDepth, enqueueCallbacks, flushPending } from "@/internal/utils/scheduler";

type NodeKey = string | symbol;

const emptyTarget = Object.freeze({});

function setTrap(_: object, prop: NodeKey): never {
    const isString = typeof prop === "string";
    const key = isString ? prop : prop.toString();
    const isGetOrSet = isString && (key === "get" || key === "set");
    throw new TypeError(
        isGetOrSet
            ? `Cannot overwrite "${key}" on a notifier.`
            : `Cannot directly assign to property "${key}" on a notifier. Use ".set()" instead.`
    );
}

abstract class Node {
    protected state: unknown;
    public resolved: boolean;
    protected listeners?: Set<VoidCallback>;
    protected children?: Map<NodeKey, ChildNode>;
    public proxy: object;
    protected linkedFromNodes?: Set<ChildNode>;

    constructor(state: unknown, proxy?: object) {
        this.state = state;
        this.resolved = false;
        this.proxy = proxy ?? this.createProxy();
    }

    public abstract dispose(): void;

    public peek() { return this.state; }

    public get = (): unknown => {
        if (!this.resolved) {
            this.resolveSubtree(this.state);
        }
        return this.state;
    };

    private set = (state: SetState<unknown>) => {
        const prevState = this.get();
        const newState = isFunction(state)
            ? (state as StateUpdater<unknown>)(prevState)
            : state;
        if (prevState !== newState) {
            if (isChildNode(this)) {
                const parentState = this.parent.state;
                (parentState as any)[this.key] = newState;
            }
            this.state = newState;
            this.propagateUpdate();
            this.syncChildren();
            if (batchDepth === 0) {
                flushPending();
            }
        }
    };

    private subscribe = (callback: VoidCallback) => {
        if (!this.listeners) {
            this.listeners = new Set();
        }
        this.listeners.add(callback);
        return () => {
            if (!this.listeners) return;
            this.listeners.delete(callback);
            if (!this.listeners.size) {
                this.listeners = undefined;
            }
        };
    };

    private bridgePath(keys: [NodeKey, ...NodeKey[]]) {
        let parentNode = this as Node;
        const rootNode = (isChildNode(this) ? this.root : this) as RootNode;
        for (let index = 0; index < keys.length - 1; index++) {
            const key = keys[index];
            const state = (parentNode.state as any)[key];
            const childNode = new ChildNode(key, rootNode, parentNode, state);
            if (!parentNode.children) {
                parentNode.children = new Map();
            }
            parentNode.children.set(key, childNode);
            parentNode = childNode;
        }
        const key = keys[keys.length - 1];
        const currentNode = new ChildNode(
            key, rootNode, parentNode, (parentNode.state as any)[key]
        );
        return currentNode;
    }

    private resolveSubtree(state: unknown, keys?: [NodeKey, ...NodeKey[]]): ChildNode | undefined {
        if (!isObject(state)) {
            if (!keys) this.resolved = true;
            return;
        }

        if (isNotifier(state)) {
            if (keys) {
                const currentNode = this.bridgePath(keys);
                currentNode.establishLink();
                (currentNode.parent.state as any)[currentNode.key] = currentNode.state;
                if (currentNode.parent !== this) {
                    return currentNode.parent as ChildNode;
                }
            } else if (isChildNode(this)) {
                this.establishLink();
            }
        } else {
            let currentNode: ChildNode | undefined;
            const isDirectChild = (keys?.length ?? 0) === 1;

            const handleEntry = (key: NodeKey, value: unknown) => {
                const childNode = isDirectChild ? this.children?.get(key) : undefined;
                if (childNode) {
                    if (childNode.resolved) return;
                    childNode.resolveSubtree(value);
                } else if (!isFunction(value)) {
                    if (currentNode) {
                        currentNode.resolveSubtree(value, [key]);
                    } else {
                        currentNode = this.resolveSubtree(value, [...(keys ?? []), key]);
                    }
                }
            };

            if (isArray(state)) {
                for (let index = 0; index < state.length; index++) {
                    handleEntry(`${index}`, state[index]);
                }
            } else {
                for (const key in state) {
                    if (Object.hasOwn(state, key)) {
                        handleEntry(key, (state as any)[key]);
                    }
                }
            }
            if (currentNode) {
                currentNode.resolved = true;
                if (currentNode.parent !== this) {
                    return currentNode.parent as ChildNode;
                }
            }
            if (!keys) this.resolved = true;
        }
    }

    public addLinkedFromNode(node: ChildNode) {
        if (!this.linkedFromNodes) {
            this.linkedFromNodes = new Set();
        }
        this.linkedFromNodes.add(node);
        if (isChildNode(this)) {
            this.root.addLinkedNode(this);
        }
    }

    public removeLinkedFromNode(node: ChildNode) {
        if (this.linkedFromNodes) {
            this.linkedFromNodes.delete(node);
            if (!this.linkedFromNodes.size) {
                this.linkedFromNodes = undefined;
                if (isChildNode(this) && !this.isLinkedToNode) {
                    this.root.removeLinkedNode(this);
                }
            }
        }
    }

    private propagateUpdate() {
        if (isChildNode(this) && this.parent.resolved) {
            this.parent.state = shallowCopy(this.parent.state as object);
            this.parent.propagateUpdate();
        }
        this.notifyLinkedFromNodes();
        this.notifyListeners();
    }

    private syncChildren() {
        if (!this.children) return;
        for (const child of this.children.values()) {
            const prevState = child.state;
            const newState = (this.state as any)[child.key];
            if (prevState !== newState) {
                child.state = newState;
                child.notifyLinkedFromNodes();
                child.notifyListeners();
                child.syncChildren();
            }
        }
    }

    private notifyLinkedFromNodes() {
        this.linkedFromNodes?.forEach((node) => {
            (node.parent.state as any)[node.key] = this.state;
            node.state = this.state;
            node.parent.notifyListeners();
        });
    }

    private notifyListeners() {
        if (this.listeners?.size) {
            enqueueCallbacks(this.listeners);
        }
    }

    private createProxy() {
        return new Proxy(
            emptyTarget,
            {
                get: (_, prop) => {
                    if (prop === "get") return this.get;
                    if (prop === "set") return this.set;
                    if (prop === subscribeSymbol) return this.subscribe;
                    if (prop === disposeSymbol) return this.dispose;
                    if (prop === notifierSymbol) return true;
                    if (prop === getNodeSymbol) return this;

                    const state = this.state;
                    if (isObject(state) && Object.hasOwn(state, prop)) {
                        const value = (state as any)[prop];
                        if (isFunction(value)) return value;

                        if (!this.children) {
                            this.children = new Map();
                        }
                        let childNode = this.children.get(prop);
                        if (!childNode) {
                            const rootNode = (isChildNode(this) ? this.root : this) as RootNode;
                            childNode = new ChildNode(prop, rootNode, this, value);
                            this.children.set(prop, childNode);
                        }
                        return childNode.proxy;
                    }
                },
                set: setTrap
            }
        );
    }
}

export class RootNode extends Node {
    private linkedNodes?: Set<ChildNode>;

    constructor(state: unknown) {
        super(state);
    }

    public dispose = () => {
        if (this.linkedFromNodes) {
            this.linkedFromNodes.forEach((node) => node.severLink(false));
            this.linkedFromNodes = undefined;
        }
        if (this.linkedNodes) {
            this.linkedNodes.forEach((node) => node.dispose());
            this.linkedNodes = undefined;
        }
    };

    public addLinkedNode(node: ChildNode) {
        if (!this.linkedNodes) {
            this.linkedNodes = new Set();
        }
        this.linkedNodes.add(node);
    }

    public removeLinkedNode(node: ChildNode) {
        if (this.linkedNodes) {
            this.linkedNodes.delete(node);
            if (!this.linkedNodes.size) {
                this.linkedNodes = undefined;
            }
        }
    }
}

export class ChildNode extends Node {
    public key: NodeKey;
    public root: RootNode;
    public parent: Node;
    private linkedToNode?: Node;

    constructor(key: NodeKey, root: RootNode, parent: Node, state: unknown) {
        super(state, isNotifier(state) ? state : undefined);
        this.key = key;
        this.root = root;
        this.parent = parent;
        this.resolved = parent.resolved;
    }

    public get isLinkedToNode() { return !!this.linkedToNode; }

    public dispose() {
        if (this.linkedFromNodes) {
            this.linkedFromNodes.forEach((node) => node.severLink(false));
            this.linkedFromNodes = undefined;
        }
        this.severLink();
    }

    public establishLink() {
        const linkedToNode: Node = (this.proxy as any)[getNodeSymbol];
        linkedToNode.addLinkedFromNode(this);
        this.linkedToNode = linkedToNode;
        this.root.addLinkedNode(this);
        const state = linkedToNode.get();
        (this.parent.peek() as any)[this.key] = state;
        this.state = state;
        this.resolved = true;
    }

    public severLink(removeFromLinkedToNode = true) {
        if (this.linkedToNode) {
            if (removeFromLinkedToNode) {
                this.linkedToNode.removeLinkedFromNode(this);
            }
            this.linkedToNode = undefined;
            this.proxy = emptyTarget;
        }
    }
}