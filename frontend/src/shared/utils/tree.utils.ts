export interface HierarchicalNode<T = any> {
  id: string | number;
  label: string;
  code?: string;
  parentId: string | number | null;
  depth: number;
  path: string;
  item: T;
  children: HierarchicalNode<T>[];
}

/**
 * Checks whether the given list of items represents hierarchical data (e.g., self-referencing parent-child).
 */
export function isHierarchicalData(items: any[]): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.some(
    (item) =>
      (item.parentDepartmentId !== undefined && item.parentDepartmentId !== null) ||
      (item.parentId !== undefined && item.parentId !== null) ||
      (Array.isArray(item.children) && item.children.length > 0)
  );
}

/**
 * Builds a tree structure and a flattened preorder list from items with parent references.
 */
export function buildTreeHierarchy<T = any>(
  items: T[],
  valueField = "id",
  labelField = "name"
): {
  rootNodes: HierarchicalNode<T>[];
  flattenedNodes: HierarchicalNode<T>[];
  nodeMap: Map<string, HierarchicalNode<T>>;
} {
  const nodeMap = new Map<string, HierarchicalNode<T>>();
  const rootNodes: HierarchicalNode<T>[] = [];

  if (!Array.isArray(items) || items.length === 0) {
    return { rootNodes: [], flattenedNodes: [], nodeMap };
  }

  // Handle nested items (e.g. DepartmentTreeDTO with children)
  const isNested = items.some((item: any) => Array.isArray(item.children) && item.children.length > 0);
  if (isNested) {
    const processNested = (node: any, depth = 0, parentPath = ""): HierarchicalNode<T> => {
      const id = node[valueField] ?? node.id;
      const label = node[labelField] ?? node.name ?? node.code ?? String(id);
      const path = parentPath ? `${parentPath} > ${label}` : label;
      const hierNode: HierarchicalNode<T> = {
        id,
        label,
        code: node.code,
        parentId: node.parentId ?? null,
        depth,
        path,
        item: node,
        children: [],
      };
      nodeMap.set(String(id), hierNode);
      if (Array.isArray(node.children)) {
        hierNode.children = node.children.map((child: any) =>
          processNested(child, depth + 1, path)
        );
      }
      return hierNode;
    };

    items.forEach((item) => {
      rootNodes.push(processNested(item));
    });

    const flattenedNodes: HierarchicalNode<T>[] = [];
    const traverse = (nodes: HierarchicalNode<T>[]) => {
      nodes.forEach((node) => {
        flattenedNodes.push(node);
        if (node.children.length > 0) traverse(node.children);
      });
    };
    traverse(rootNodes);

    return { rootNodes, flattenedNodes, nodeMap };
  }

  // Handle flat items with parentDepartmentId or parentId
  items.forEach((item: any) => {
    const id = item[valueField] ?? item.id;
    const label = item[labelField] ?? item.name ?? item.code ?? String(id);
    const parentId =
      item.parentDepartmentId !== undefined
        ? item.parentDepartmentId
        : item.parentId !== undefined
        ? item.parentId
        : null;

    nodeMap.set(String(id), {
      id,
      label,
      code: item.code,
      parentId,
      depth: 0,
      path: label,
      item,
      children: [],
    });
  });

  // Link children to parents
  nodeMap.forEach((node) => {
    if (node.parentId != null && nodeMap.has(String(node.parentId))) {
      const parent = nodeMap.get(String(node.parentId))!;
      parent.children.push(node);
    } else {
      rootNodes.push(node);
    }
  });

  // Compute depths and hierarchical paths
  const assignDepthAndPath = (
    nodes: HierarchicalNode<T>[],
    depth = 0,
    parentPath = ""
  ) => {
    nodes.forEach((node) => {
      node.depth = depth;
      node.path = parentPath ? `${parentPath} > ${node.label}` : node.label;
      assignDepthAndPath(node.children, depth + 1, node.path);
    });
  };
  assignDepthAndPath(rootNodes);

  // Flatten in preorder (parent immediately followed by its children)
  const flattenedNodes: HierarchicalNode<T>[] = [];
  const traverse = (nodes: HierarchicalNode<T>[]) => {
    nodes.forEach((node) => {
      flattenedNodes.push(node);
      if (node.children.length > 0) {
        traverse(node.children);
      }
    });
  };
  traverse(rootNodes);

  return { rootNodes, flattenedNodes, nodeMap };
}

/**
 * Returns all descendant IDs (children, grandchildren, etc.) of a given node ID.
 * Helpful to prevent circular parent references.
 */
export function getDescendantIds(
  nodeId: string | number,
  nodeMap: Map<string, HierarchicalNode>
): Set<string> {
  const descendants = new Set<string>();
  const collect = (currId: string | number) => {
    const node = nodeMap.get(String(currId));
    if (!node) return;
    for (const child of node.children) {
      descendants.add(String(child.id));
      collect(child.id);
    }
  };
  collect(nodeId);
  return descendants;
}

/**
 * Format a label with tree branch symbols and indentation for standard select options.
 */
export function formatTreeOptionLabel(label: string, depth: number): string {
  if (depth === 0) return `🏢 ${label}`;
  const prefix = "　".repeat(depth - 1) + "└─ ";
  return `${prefix}📁 ${label}`;
}
