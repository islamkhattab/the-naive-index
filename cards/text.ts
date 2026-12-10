/**
 * Walks a React element tree (calling function components) and returns its text children, in order.
 * Used by tests to prove each card carries the disclaimer and the domain (spec 005 R11, SC-002).
 */
import { isValidElement, type ReactNode } from "react";

export function collectText(node: ReactNode): string[] {
  if (node === null || node === undefined || typeof node === "boolean") return [];
  if (typeof node === "string") return [node];
  if (typeof node === "number") return [String(node)];
  if (Array.isArray(node)) return node.flatMap((n) => collectText(n as ReactNode));
  if (isValidElement(node)) {
    const { type, props } = node as { type: unknown; props: { children?: ReactNode } };
    if (typeof type === "function") {
      return collectText((type as (p: unknown) => ReactNode)(props));
    }
    return collectText(props.children);
  }
  return [];
}
