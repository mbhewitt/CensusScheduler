"use client";

import { Highlight } from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { TextAlign } from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import {
  LinkBubbleMenu,
  LinkBubbleMenuHandler,
  MenuButtonAddTable,
  MenuButtonBold,
  MenuButtonBulletedList,
  MenuButtonEditLink,
  MenuButtonHighlightColor,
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
  RichTextEditor,
  type RichTextEditorProps,
  type RichTextEditorRef,
  TableBubbleMenu,
} from "mui-tiptap";
import { forwardRef, useEffect, useRef } from "react";

import { textToHtml } from "@/utils/richText";

export const editorExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TextStyleKit,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TableKit.configure({ table: { resizable: true } }),
  LinkBubbleMenuHandler,
];

// The Google-Docs-like toolbar (#873). Spelling underlines come from the
// browser's own spellcheck (phase c adds grammar + BM style).
export const RichEditor = forwardRef<
  RichTextEditorRef,
  Pick<RichTextEditorProps, "content" | "onUpdate">
>(function RichEditor(props, ref) {
  return (
    <RichTextEditor
      {...props}
      editorProps={{ attributes: { spellcheck: "true" } }}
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
          <MenuButtonAddTable />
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
