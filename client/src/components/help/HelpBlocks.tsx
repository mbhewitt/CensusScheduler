import { EditableContent } from "@/components/content/EditableContent";
import type { IResHelpTopic } from "@/help/types";

// The words of one topic. Readers see what the server sent; content editors
// also get Edit and History on each piece.
export const HelpBlocks = ({ topic }: { topic: IResHelpTopic }) => (
  <>
    {topic.blocks.map((block) => (
      <EditableContent
        fallbackHtml={block.builtInHtml ?? block.html}
        key={block.slug}
        slug={block.slug}
      />
    ))}
  </>
);
