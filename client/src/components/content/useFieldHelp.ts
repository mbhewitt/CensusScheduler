import useSWR from "swr";

import { FIELD_HELP, fieldHelpSlug, type FieldHelpKey } from "@/lib/fieldHelp";
import { fetcherGet } from "@/utils/fetcher";
import { htmlToText } from "@/utils/richText";

// The helper line under a setup form field (#399): the published text, else
// the built-in one. Published empty = no line.
export const useFieldHelp = () => {
  const { data } = useSWR<Record<string, { html: string }>>(
    "/api/content",
    fetcherGet
  );

  return (key: FieldHelpKey): string => {
    const saved = data?.[fieldHelpSlug(key)];
    return saved ? htmlToText(saved.html) : FIELD_HELP[key].text;
  };
};
