import unified from 'unified';
import markdown from 'remark-parse';
import type * as notion from './notion';
import {
  BlocksOptions,
  parseBlocks,
  parseRichText,
  RichTextOptions,
} from './parser/internal';
import type * as md from './markdown';
import gfm from 'remark-gfm';
import remarkMath from 'remark-math';

// Resolve references before block and inline parsing so they share the same
// formatting, URL validation and image handling as inline destinations.
function resolveReferences(root: md.Root): md.Root {
  const definitions = new Map<string, md.Definition>();
  const references: {
    parent: md.Parent;
    index: number;
    node: md.LinkReference | md.ImageReference;
  }[] = [];

  function collect(parent: md.Parent) {
    parent.children.forEach((node, index) => {
      if (node.type === 'definition') {
        if (!definitions.has(node.identifier)) {
          definitions.set(node.identifier, node);
        }
      } else if (
        node.type === 'linkReference' ||
        node.type === 'imageReference'
      ) {
        references.push({parent, index, node});
      } else if ('children' in node) {
        collect(node);
      }
    });
  }

  collect(root);
  for (const {parent, index, node} of references) {
    const definition = definitions.get(node.identifier);
    if (!definition) continue;
    const {url, title} = definition;
    parent.children[index] =
      node.type === 'linkReference'
        ? {...node, type: 'link', url, title}
        : {...node, type: 'image', url, title};
  }
  return root;
}

/**
 * Parses Markdown content into Notion Blocks.
 *
 * @param body Any Markdown or GFM content
 * @param options Any additional option
 */
export function markdownToBlocks(
  body: string,

  options?: BlocksOptions,
): notion.Block[] {
  const root = unified().use(markdown).use(gfm).use(remarkMath).parse(body);
  return parseBlocks(resolveReferences(root as unknown as md.Root), options);
}

/**
 * Parses inline Markdown content into Notion RichText objects.
 * Only supports plain text, italics, bold, strikethrough, inline code, and hyperlinks.
 *
 * @param text any inline Markdown or GFM content
 * @param options Any additional option
 */
export function markdownToRichText(
  text: string,
  options?: RichTextOptions,
): notion.RichText[] {
  const root = unified().use(markdown).use(gfm).parse(text);
  return parseRichText(resolveReferences(root as unknown as md.Root), options);
}
