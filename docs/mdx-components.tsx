import type { MDXComponents } from 'mdx/types';
import { useMDXComponents as useBaseComponents } from 'nextra-theme-docs';

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...useBaseComponents(components),
    ...components,
  };
}
