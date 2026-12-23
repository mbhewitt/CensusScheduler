import { Box, Divider, Typography } from "@mui/material";
import parse, {
  type DOMNode,
  domToReact,
  Element,
  type HTMLReactParserOptions,
} from "html-react-parser";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import { Scenario } from "@/app/training/Scenario";
import { OfflineLink } from "@/components/general/OfflineLink";
import { resolvePageHref } from "@/lib/help.logic";
import { scenarioFromRows } from "@/utils/trainingHtml";
import { isHtml } from "@/utils/richText";

// Renders a description: editor HTML (#795 a2) via ContentHtml, or a legacy
// plain-text one as below.
//
// Renders a plain-text description (shift_details / position_details /
// shift notes) with real paragraph spacing, bullet lists, inline **bold**,
// and horizontal dividers.
//
// These fields are stored as plain text with newlines. Rendered as a bare
// React child they collapse into one run-on block (whitespace folding), so
// this turns blank-line/newline breaks into spaced paragraphs, groups
// consecutive "- " / "• " lines into a bulleted list, renders a line of only
// dashes/asterisks/underscores ("---") as a divider, and turns **text** into
// bold. Authors can put a "---" line between two notes to separate them.
interface IFormattedTextProps {
  text: string;
}

// A bare URL, minus trailing sentence punctuation ("…/photos." links /photos).
const URL_RE = /(https?:\/\/[^\s<>]*[^\s<>.,;:!?'")\]])/g;

// Bare URLs become links (OfflineLink, so tablets offer to email them).
const linkify = (text: string): ReactNode =>
  text
    .split(URL_RE)
    .map((part, index) =>
      index % 2 ? (
        <OfflineLink asMuiLink href={part} key={index} label={part} />
      ) : (
        <Fragment key={index}>{part}</Fragment>
      )
    );

// Turn inline **bold** markers into <strong>. Simple, non-nested.
export const renderInline = (text: string): ReactNode => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    return bold ? (
      <strong key={index}>{linkify(bold[1])}</strong>
    ) : (
      <Fragment key={index}>{linkify(part)}</Fragment>
    );
  });
};

const textOf = (nodes: DOMNode[]): string =>
  nodes
    .map((n) =>
      n.type === "text"
        ? (n as unknown as { data: string }).data
        : n instanceof Element
          ? textOf(n.children as DOMNode[])
          : ""
    )
    .join("");

// External links go through OfflineLink (new tab + icon off playa, "email me
// this link" on the offline tablets); in-app links use next/link.
const parseOptions: HTMLReactParserOptions = {
  replace: (node) => {
    if (!(node instanceof Element) || node.name !== "a") return;
    let href = node.attribs.href ?? "";
    // "#page=<key>": a link to an app page that survives a route rename
    if (href.startsWith("#page=")) {
      const path = resolvePageHref(href);
      // a page that no longer exists: keep the words, drop the link
      if (path === null) {
        return <>{domToReact(node.children as DOMNode[], parseOptions)}</>;
      }
      href = path;
    }
    if (/^https?:\/\//i.test(href)) {
      return (
        <OfflineLink
          asMuiLink
          href={href}
          label={textOf(node.children as DOMNode[])}
        />
      );
    }
    if (href.startsWith("/")) {
      return (
        <Link href={href}>
          {domToReact(node.children as DOMNode[], parseOptions)}
        </Link>
      );
    }
  },
};

// training pages: a scenario table (utils/trainingHtml) becomes the exercise
const elements = (node: Element, name: string): Element[] =>
  (node.children as DOMNode[]).flatMap((c) =>
    !(c instanceof Element)
      ? []
      : c.name === name
        ? [c]
        : elements(c, name)
  );
const scenarioOptions: HTMLReactParserOptions = {
  replace: (node, index) => {
    if (node instanceof Element && node.name === "table") {
      const scenario = scenarioFromRows(
        elements(node, "tr").map((tr) =>
          elements(tr, "td").map((td) =>
            textOf(td.children as DOMNode[]).replace(/\s+/g, " ")
          )
        )
      );
      if (scenario) return <Scenario {...scenario} />;
    }
    return parseOptions.replace?.(node, index);
  },
};

// Stored HTML is sanitized on save and again by the APIs that send it
// (lib/content.ts).
export const ContentHtml = ({
  html,
  scenarios,
}: {
  html: string;
  scenarios?: boolean;
}) => (
  <Box
    sx={{
      "& > :first-of-type": { mt: 0 },
      "& > :last-child": { mb: 0 },
      "& h2": { mb: 1, mt: 2, typography: "h5" },
      "& h3": { mb: 1, mt: 2, typography: "h6" },
      // warnings (#440 help)
      "& blockquote": {
        borderColor: "warning.main",
        borderLeft: 4,
        borderLeftStyle: "solid",
        m: 0,
        mb: 1,
        pl: 2,
      },
      "& img": { height: "auto", maxWidth: "100%" },
      // #795 review diffs (htmlDiff); saved copy never contains these
      "& ins": { bgcolor: "rgba(46, 125, 50, 0.2)", textDecoration: "none" },
      "& del": { bgcolor: "rgba(211, 47, 47, 0.2)" },
      "& p": { mb: 1, mt: 0 },
      "& table": { borderCollapse: "collapse" },
      "& td, & th": { border: 1, borderColor: "divider", p: 0.5 },
    }}
  >
    {parse(html, scenarios ? scenarioOptions : parseOptions)}
  </Box>
);

export const FormattedText = ({ text }: IFormattedTextProps) => {
  if (isHtml(text)) return <ContentHtml html={text} />;
  const lines = (text ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (key: string) => {
    if (bullets.length === 0) return;
    blocks.push(
      <Box
        component="ul"
        key={key}
        sx={{ my: 0.5, pl: 3, "& li": { mb: 0.5 } }}
      >
        {bullets.map((bullet, index) => (
          <Typography component="li" key={index} variant="body2">
            {renderInline(bullet)}
          </Typography>
        ))}
      </Box>
    );
    bullets = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    // horizontal rule: a line of only --- / *** / ___ (3+) becomes a divider,
    // e.g. to separate two distinct notes stored in one field.
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flushBullets(`ul-${index}`);
      blocks.push(<Divider key={index} sx={{ my: 1.5 }} />);
      return;
    }
    const bulletMatch = line.match(/^[-•]\s+(.*)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1]);
      return;
    }
    flushBullets(`ul-${index}`);
    if (line) {
      blocks.push(
        <Typography key={index} sx={{ mb: 1 }} variant="body2">
          {renderInline(line)}
        </Typography>
      );
    }
  });
  flushBullets("ul-end");

  return <>{blocks}</>;
};
