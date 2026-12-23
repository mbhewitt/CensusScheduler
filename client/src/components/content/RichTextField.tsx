"use client";

import {
  AltRoute as AltRouteIcon,
  Apps as AppsIcon,
} from "@mui/icons-material";
import { ListSubheader, Menu, MenuItem } from "@mui/material";
import { Highlight } from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import type { EditorView } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import {
  LinkBubbleMenu,
  LinkBubbleMenuHandler,
  MenuButton,
  MenuButtonAddTable,
  MenuButtonBold,
  MenuButtonBulletedList,
  MenuButtonEditLink,
  MenuButtonHighlightColor,
  MenuButtonImageUpload,
  MenuButtonIndent,
  MenuButtonItalic,
  MenuButtonOrderedList,
  MenuButtonRedo,
  MenuButtonRemoveFormatting,
  MenuButtonTextColor,
  MenuButtonUnderline,
  MenuButtonUndo,
  MenuButtonUnindent,
  MenuControlsContainer,
  MenuDivider,
  MenuSelectFontSize,
  MenuSelectHeading,
  MenuSelectTextAlign,
  ResizableImage,
  RichTextEditor,
  type RichTextEditorProps,
  type RichTextEditorRef,
  TableBubbleMenu,
  useRichTextEditorContext,
} from "mui-tiptap";
import { forwardRef, useEffect, useRef, useState } from "react";
import useSWR from "swr";

import {
  pageListAdmin,
  pageListDefault,
  pageListSuperAdmin,
} from "@/components/layout/pageList";
import { pageHref } from "@/lib/help.logic";
import { fetcherGet } from "@/utils/fetcher";
import { textToHtml } from "@/utils/richText";
import { blocksToHtml, SCENARIO_TEMPLATE } from "@/utils/trainingHtml";

// #873 b: images go to /api/content/images and the html keeps that short src
// (never a data: URL — the sanitizer drops those).
const uploadImages = async (files: File[]) => {
  const images = [];
  for (const file of files) {
    const res = await fetch("/api/content/images", {
      body: file,
      headers: { "Content-Type": file.type },
      method: "POST",
    });
    const body = await res.json();
    if (!res.ok) {
      window.alert(body.message ?? "Image upload failed.");
      continue;
    }
    images.push({ alt: file.name.replace(/\.[^.]+$/, ""), src: body.src });
  }
  return images;
};
const imageFiles = (list?: FileList | null) =>
  Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
// pasted / dropped image files: upload, then insert at the caret / drop point
const insertUploaded = (view: EditorView, files: File[], pos?: number) => {
  uploadImages(files).then((images) => {
    const { schema, selection, tr } = view.state;
    const at = pos ?? selection.from;
    images
      .reverse()
      .forEach((attrs) => tr.insert(at, schema.nodes.image.create(attrs)));
    view.dispatch(tr);
  });
};

// Every place in the app a link can point to: the nav pages, plus the pop-ups
// that open over any page from the URL hash (Header.tsx).
type Place = { label: string; path: string };
const flatten = (list: { children?: Place[]; label: string; path: string }[]) =>
  list.flatMap(({ children, label, path }) =>
    children
      ? children.map((c) => ({ ...c, label: `${label}: ${c.label}` }))
      : [{ label, path }]
  );
export const APP_PLACES: { group: string; places: Place[] }[] = [
  { group: "Pages", places: flatten(pageListDefault) },
  {
    group: "Pop-ups (open over the current page)",
    places: [
      { label: "Your profile", path: "#profile" },
      { label: "Settings", path: "#settings" },
    ],
  },
  { group: "Admin pages", places: flatten(pageListAdmin) },
  { group: "Admin setup pages", places: flatten(pageListSuperAdmin) },
];

// Help text stores page links by key and help links by topic, so both survive a
// route rename (lib/help.logic.ts).
const helpPlaces = (sections: { topic: string; topicTitle: string }[]) => [
  ...APP_PLACES.map(({ group, places }) => ({
    group,
    places: places.map((p) => ({ ...p, path: pageHref(p.path) })),
  })),
  {
    group: "Help sections",
    places: [
      ...new Map(
        sections
          .filter((s) => s.topic)
          .map(({ topic, topicTitle }) => [
            topic,
            { label: topicTitle, path: `/help#${topic}` },
          ])
      ).values(),
    ],
  },
];

// Toolbar menu: link the selected text to a place in the app (or insert the
// place's name as a link when nothing is selected). External links still go
// through the regular link button.
const MenuButtonAppLink = ({ isHelp }: { isHelp?: boolean }) => {
  const editor = useRichTextEditorContext();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data: sections } = useSWR<{ topic: string; topicTitle: string }[]>(
    isHelp ? "/api/help-editing" : null,
    fetcherGet
  );
  const pick = ({ label, path }: Place) => {
    setAnchor(null);
    if (!editor) return;
    const chain = editor.chain().focus();
    if (editor.state.selection.empty) {
      chain
        .insertContent({
          marks: [{ attrs: { href: path, target: null }, type: "link" }],
          text: label,
          type: "text",
        })
        .run();
    } else {
      chain.extendMarkRange("link").setLink({ href: path, target: null }).run();
    }
  };
  return (
    <>
      <MenuButton
        IconComponent={AppsIcon}
        onClick={(event) => setAnchor(event.currentTarget)}
        tooltipLabel="Link to a page in the app"
      />
      <Menu anchorEl={anchor} onClose={() => setAnchor(null)} open={!!anchor}>
        {(isHelp ? helpPlaces(sections ?? []) : APP_PLACES).flatMap(
          ({ group, places }) => [
            <ListSubheader key={group}>{group}</ListSubheader>,
            ...places.map((place) => (
              <MenuItem
                dense
                key={`${group}-${place.path}`}
                onClick={() => pick(place)}
              >
                {place.label}
              </MenuItem>
            )),
          ]
        )}
      </Menu>
    </>
  );
};

// training pages only: the table that volunteers see as a scenario
const MenuButtonScenario = () => {
  const editor = useRichTextEditorContext();
  return (
    <MenuButton
      IconComponent={AltRouteIcon}
      onClick={() =>
        editor
          ?.chain()
          .focus()
          .insertContent(
            blocksToHtml([{ type: "scenario", ...SCENARIO_TEMPLATE }])
          )
          .run()
      }
      tooltipLabel='Add a "What would you do?" scenario'
    />
  );
};

export const editorExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyleKit,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TableKit.configure({ table: { resizable: true } }),
  LinkBubbleMenuHandler,
  ResizableImage,
];

// The Google-Docs-like toolbar (#873). Spelling underlines come from the
// browser's own spellcheck (phase c adds grammar + BM style).
export const RichEditor = forwardRef<
  RichTextEditorRef,
  Pick<RichTextEditorProps, "content" | "onUpdate"> & {
    isHelp?: boolean;
    scenarios?: boolean;
  }
>(function RichEditor({ isHelp, scenarios, ...props }, ref) {
  return (
    <RichTextEditor
      {...props}
      editorProps={{
        attributes: { spellcheck: "true" },
        handleDrop: (view, event) => {
          const files = imageFiles(event.dataTransfer?.files);
          if (!files.length) return false;
          event.preventDefault();
          insertUploaded(
            view,
            files,
            view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
          );
          return true;
        },
        handlePaste: (view, event) => {
          const files = imageFiles(event.clipboardData?.files);
          if (!files.length) return false;
          event.preventDefault();
          insertUploaded(view, files);
          return true;
        },
      }}
      extensions={editorExtensions}
      immediatelyRender={false}
      ref={ref}
      renderControls={() => (
        <MenuControlsContainer>
          <MenuSelectHeading />
          <MenuSelectFontSize />
          <MenuDivider />
          <MenuButtonBold />
          <MenuButtonItalic />
          <MenuButtonUnderline />
          <MenuButtonTextColor />
          <MenuButtonHighlightColor />
          <MenuDivider />
          <MenuSelectTextAlign />
          <MenuButtonBulletedList />
          <MenuButtonOrderedList />
          <MenuButtonIndent />
          <MenuButtonUnindent />
          <MenuDivider />
          <MenuButtonEditLink />
          <MenuButtonAppLink isHelp={isHelp} />
          <MenuButtonImageUpload
            inputProps={{ accept: "image/png,image/jpeg,image/gif,image/webp" }}
            onUploadFiles={uploadImages}
          />
          <MenuButtonAddTable />
          {scenarios && <MenuButtonScenario />}
          <MenuButtonRemoveFormatting />
          <MenuDivider />
          <MenuButtonUndo />
          <MenuButtonRedo />
        </MenuControlsContainer>
      )}
      shouldRerenderOnTransaction
    >
      {() => (
        <>
          <LinkBubbleMenu />
          <TableBubbleMenu />
        </>
      )}
    </RichTextEditor>
  );
});

interface IRichTextFieldProps {
  onChange: (html: string) => void;
  value: string;
}

// A form field (react-hook-form Controller) version of the editor. Legacy
// plain-text values open converted, so they look as volunteers see them.
const RichTextField = ({ onChange, value }: IRichTextFieldProps) => {
  const rteRef = useRef<RichTextEditorRef>(null);
  // follow outside changes (form reset after load, a version picked from History)
  useEffect(() => {
    const editor = rteRef.current?.editor;
    const html = textToHtml(value ?? "");
    if (editor && html !== editor.getHTML()) {
      editor.commands.setContent(html, { emitUpdate: false });
    }
  }, [value]);
  return (
    <RichEditor
      content={textToHtml(value ?? "")}
      onUpdate={({ editor }) => onChange(editor.getHTML())}
      ref={rteRef}
    />
  );
};

export default RichTextField;
