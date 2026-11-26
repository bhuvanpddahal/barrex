import type {
    NodeKey,
    SetState,
    StateUpdater,
    VoidCallback
} from "./types";
import {
    disposeSymbol,
    getNodeSymbol,
    notifierSymbol,
    nullSymbol,
    subscribeSymbol
} from "./symbols";
import {
    isArray,
    isFunction,
    isNotifier,
    isObjectOrArray,
    isPrimitive,
    shallowCopy
} from "./utils/helpers";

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
    public abstract peek(): unknown;
    public abstract set(state: SetState<unknown>, fromChild?: boolean): boolean;

    public get = (): unknown => {
        const state = this.peek();
        if (this.resolved) return state;
        this.resolveSubtree(state);
        return this.state;
    };

    public dispatchSet = (state: SetState<unknown>) => {
        return this.set(state, false);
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

    protected notifyListeners() {
        this.listeners?.forEach((listener) => listener());
    }

    protected notifyLinkedFromNodes(newState: unknown) {
        this.linkedFromNodes?.forEach((node) => {
            node.state = newState;
            (node.parent.peek() as any)[node.key] = newState;
            if (node.parent.resolved) {
                node.parent.set(shallowCopy);
            }
        });
    }

    public addLinkedFromNode(node: ChildNode) {
        if (!this.linkedFromNodes) {
            this.linkedFromNodes = new Set();
        }
        this.linkedFromNodes.add(node);
        if (this instanceof ChildNode) {
            this.root.addLinkedNode(this);
        }
    }

    public removeLinkedFromNode(node: ChildNode) {
        if (this.linkedFromNodes) {
            this.linkedFromNodes.delete(node);
            if (!this.linkedFromNodes.size) {
                this.linkedFromNodes = undefined;
                if (this instanceof ChildNode && !this.isLinkedToNode) {
                    this.root.removeLinkedNode(this);
                }
            }
        }
    }

    private bridgePath(keys: [NodeKey, ...NodeKey[]]) {
        let parentNode = this as Node;
        const rootNode = (this instanceof ChildNode ? this.root : this) as RootNode;
        for (let index = 0; index < keys.length - 1; index++) {
            const key = keys[index];
            const state = (parentNode.peek() as any)[key];
            const childNode = new ChildNode(key, rootNode, parentNode, state);
            if (!parentNode.children) {
                parentNode.children = new Map();
            }
            parentNode.children.set(key, childNode);
            parentNode = childNode;
        }
        const key = keys[keys.length - 1];
        const currentNode = new ChildNode(
            key, rootNode, parentNode, (parentNode.peek() as any)[key]
        );
        return currentNode;
    }

    private resolveSubtree(state: unknown, keys?: [NodeKey, ...NodeKey[]]) {
        if (isPrimitive(state)) {
            if (!keys) this.resolved = true;
            return;
        }

        if (isNotifier(state)) {
            if (keys) {
                const currentNode = this.bridgePath(keys);
                currentNode.establishLink();
                (currentNode.parent.peek() as any)[currentNode.key] = currentNode.peek();
                if (currentNode.parent !== this) {
                    return currentNode.parent as ChildNode;
                }
            } else if (this instanceof ChildNode) {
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
                    handleEntry(key, (state as any)[key]);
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

    protected reconcileChildren(prevState: unknown, newState: unknown) {
        if (!this.children || !isArray(prevState) || !isArray(newState)) {
            return;
        }
        for (const [key, child] of this.children) {
            const index = key as `${number}`;
            const prevChildState = prevState[index];
            const newChildState = newState[index];
            if (newChildState !== prevChildState) {
                child.notifySubtree();
            }
        }
    }

    private setTrap() { return false; }

    private createProxy() {
        return new Proxy(
            {},
            {
                get: (_, prop) => {
                    if (prop === "get") return this.get;
                    if (prop === "set") return this.dispatchSet;
                    if (prop === subscribeSymbol) return this.subscribe;
                    if (prop === disposeSymbol) return this.dispose;
                    if (prop === notifierSymbol) return true;
                    if (prop === getNodeSymbol) return this;

                    const state = this.peek();
                    if (isObjectOrArray(state) && Object.hasOwn(state, prop)) {
                        const value = (state as any)[prop];
                        if (isFunction(value)) return value;

                        if (!this.children) {
                            this.children = new Map();
                        }
                        let childNode = this.children.get(prop);
                        if (!childNode) {
                            const rootNode = (this instanceof ChildNode ? this.root : this) as RootNode;
                            childNode = new ChildNode(prop, rootNode, this, value);
                            this.children.set(prop, childNode);
                        }
                        return childNode.proxy;
                    }
                },
                set: this.setTrap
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

    public peek() { return this.state; }

    public set(state: SetState<unknown>, fromChild = true) {
        const prevState = this.get();
        const newState = isFunction(state)
            ? (state as StateUpdater<unknown>)(prevState)
            : state;
        if (newState !== prevState) {
            this.state = newState;
            this.notifyLinkedFromNodes(newState);
            this.notifyListeners();
            if (!fromChild) {
                this.reconcileChildren(prevState, newState);
            }
            return true;
        }
        return false;
    }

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

class ChildNode extends Node {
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

    public dispose = () => {
        if (this.linkedFromNodes) {
            this.linkedFromNodes.forEach((node) => node.severLink(false));
            this.linkedFromNodes = undefined;
        }
        this.severLink();
    }

    public peek(): unknown {
        return this.state !== nullSymbol
            ? this.state
            : (this.state = (this.parent.peek() as any)[this.key]);
    }

    public set(state: SetState<unknown>, fromChild = true) {
        const prevState = this.get();
        const newState = isFunction(state)
            ? (state as StateUpdater<unknown>)(prevState)
            : state;
        if (newState !== prevState) {
            const parentState = this.parent.peek();
            let isSet: boolean;
            if (this.parent.resolved) {
                const newParentState = shallowCopy(parentState as object);
                (newParentState as any)[this.key] = newState;
                isSet = this.parent.set(newParentState);
            } else {
                (parentState as any)[this.key] = newState;
                isSet = true;
            }
            if (isSet) {
                this.state = newState;
                this.notifyLinkedFromNodes(newState);
                this.notifyListeners();
                if (!fromChild) {
                    this.reconcileChildren(prevState, newState);
                }
                return true;
            }
            return false;
        }
        return false;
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
            this.proxy = {};
        }
    }

    public notifySubtree() {
        this.state = nullSymbol;
        this.notifyListeners();
        if (this.children) {
            for (const child of this.children.values()) {
                child.notifySubtree();
            }
        }
    }
}