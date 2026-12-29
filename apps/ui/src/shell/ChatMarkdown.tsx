import { Box, Link } from "@mui/material";
import type { ReactNode } from "react";

import {
  chatLinkLabel,
  chatLinkTarget,
  parseChatMarkdown,
  type ChatBlock,
  type ChatInline,
} from "./chatMarkdown";

const mono = {
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  fontSize: "0.8125rem",
} as const;

type RenderCode = (text: string, language: string) => ReactNode;

export function ChatMarkdown({
  text,
  onNavigate,
  renderCode,
}: {
  text: string;
  onNavigate?: (href: string) => void;
  renderCode?: RenderCode;
}) {
  return (
    <Box sx={{ minWidth: 0, overflowWrap: "anywhere", wordBreak: "break-word" }}>
      {parseChatMarkdown(text, { preserveCodeBlocks: Boolean(renderCode) }).map((block, index) => (
        <ChatBlockView key={index} block={block} onNavigate={onNavigate} renderCode={renderCode} />
      ))}
    </Box>
  );
}

function ChatBlockView({
  block,
  onNavigate,
  renderCode,
}: {
  block: ChatBlock;
  onNavigate?: (href: string) => void;
  renderCode?: RenderCode;
}) {
  if (block.type === "heading") {
    return (
      <Box
        component="p"
        sx={{
          m: 0,
          mb: 0.75,
          fontWeight: 700,
          fontSize: block.level === 1 ? "1.05rem" : "1rem",
        }}
      >
        <ChatInlines nodes={block.children} onNavigate={onNavigate} />
      </Box>
    );
  }
  if (block.type === "list") {
    return (
      <Box component={block.ordered ? "ol" : "ul"} sx={{ m: 0, mb: 0.75, pl: 2.5 }}>
        {block.items.map((item, index) => (
          <Box component="li" key={index} sx={{ mb: 0.25 }}>
            <ChatInlines nodes={item} onNavigate={onNavigate} />
          </Box>
        ))}
      </Box>
    );
  }
  if (block.type === "json" || block.type === "code") {
    return (
      <Box
        component="pre"
        sx={{
          ...mono,
          m: 0,
          mb: 0.75,
          p: 1,
          maxWidth: "100%",
          overflow: "auto",
          whiteSpace: "pre-wrap",
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
        }}
      >
        {block.type === "code" && renderCode ? renderCode(block.text, block.language) : block.text}
      </Box>
    );
  }
  return (
    <Box component="p" sx={{ m: 0, mb: 0.75, whiteSpace: "pre-wrap" }}>
      <ChatInlines nodes={block.children} onNavigate={onNavigate} />
    </Box>
  );
}

function ChatInlines({
  nodes,
  onNavigate,
}: {
  nodes: ChatInline[];
  onNavigate?: (href: string) => void;
}) {
  return nodes.map((node, index) => <ChatInlineView key={index} node={node} onNavigate={onNavigate} />);
}

function ChatInlineView({
  node,
  onNavigate,
}: {
  node: ChatInline;
  onNavigate?: (href: string) => void;
}): ReactNode {
  if (node.type === "strong") {
    return (
      <Box component="strong">
        <ChatInlines nodes={node.children} onNavigate={onNavigate} />
      </Box>
    );
  }
  if (node.type === "em") {
    return (
      <Box component="em">
        <ChatInlines nodes={node.children} onNavigate={onNavigate} />
      </Box>
    );
  }
  if (node.type === "code") {
    return (
      <Box component="code" sx={{ ...mono, px: 0.4, py: 0.1, bgcolor: "background.paper", borderRadius: 0.5 }}>
        {node.text}
      </Box>
    );
  }
  if (node.type === "link") {
    return <ChatLink href={node.href} nodes={node.children} onNavigate={onNavigate} />;
  }
  return node.text;
}

function ChatLink({
  href,
  nodes,
  onNavigate,
}: {
  href: string;
  nodes: ChatInline[];
  onNavigate?: (href: string) => void;
}) {
  const target = chatLinkTarget(href, window.location.origin);
  if (!target) {
    return <ChatInlines nodes={nodes} onNavigate={onNavigate} />;
  }
  const visible = plainInlineText(nodes);
  const label = chatLinkLabel(href, visible, window.location.origin);
  return (
    <Link
      href={target.href}
      title={href}
      target={target.internal ? undefined : "_blank"}
      rel={target.internal ? undefined : "noopener noreferrer"}
      onClick={(event) => {
        if (target.internal && onNavigate) {
          event.preventDefault();
          onNavigate(target.href);
        }
      }}
      sx={{ overflowWrap: "anywhere" }}
    >
      {label === visible ? <ChatInlines nodes={nodes} onNavigate={onNavigate} /> : label}
    </Link>
  );
}

function plainInlineText(nodes: ChatInline[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text" || node.type === "code") {
        return node.text;
      }
      return plainInlineText(node.children);
    })
    .join("");
}
