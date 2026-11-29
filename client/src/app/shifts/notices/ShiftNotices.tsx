"use client";

import { Add as AddIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Link,
  Stack,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import { useState } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import { NOTICE_TAG_RE } from "@/lib/notices";
import { fetcherGet } from "@/utils/fetcher";

interface INoticeItem {
  html: string;
  tag: string;
  targets: { id: number; kind: string; label: string }[];
}

const KIND_LABEL: Record<string, string> = {
  category: "Category",
  position: "Position",
  time: "Shift",
  type: "Shift type",
};
const targetHref = ({ id, kind }: { id: number; kind: string }) =>
  ({
    category: "/shifts/categories",
    position: `/shifts/positions/update/${id}`,
    time: `/shifts/${id}/volunteers`,
    type: `/shifts/types/update/${id}`,
  })[kind] ?? "#";

// #882: every shift notice — its text (Edit + History) and where it's tagged.
// Tags are added on the shift type (each time), position and category forms.
export const ShiftNotices = () => {
  const theme = useTheme();
  const { data, error } = useSWR<INoticeItem[]>("/api/notices", fetcherGet);
  const [newTags, setNewTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;
  const list = [
    ...data,
    ...newTags
      .filter((tag) => !data.some((n) => n.tag === tag))
      .map((tag) => ({ html: "", tag, targets: [] })),
  ];
  const isTagValid = NOTICE_TAG_RE.test(tagInput);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundColor: theme.palette.primary.light,
          backgroundImage: `linear-gradient(${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
        }}
        text="Shift notices"
      />
      <Container component="main">
        <Box component="section">
          <Typography sx={{ mb: 2 }}>
            A notice shows on every shift it&apos;s tagged on, in the sign-up
            pop-up and in assignment emails. Tag a shift time, shift type,
            category or position from its own page.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
            <TextField
              error={tagInput !== "" && !isTagValid}
              helperText="Lowercase letters, numbers and dashes, e.g. bring-a-bike"
              label="New notice tag"
              onChange={(event) => setTagInput(event.target.value.trim())}
              size="small"
              value={tagInput}
            />
            <Button
              disabled={!isTagValid}
              onClick={() => {
                setNewTags([...newTags, tagInput]);
                setTagInput("");
              }}
              startIcon={<AddIcon />}
              sx={{ alignSelf: "flex-start" }}
              variant="contained"
            >
              Add notice
            </Button>
          </Stack>
          {list.map(({ html, tag, targets }) => (
            <Card data-notice={tag} key={tag} sx={{ mb: 2 }}>
              <CardContent>
                <Typography component="h2" gutterBottom variant="h6">
                  {tag}
                </Typography>
                <EditableContent
                  fallbackHtml={
                    html || "<p><em>No text yet. Click Edit.</em></p>"
                  }
                  slug={`notice.${tag}`}
                />
                <Typography sx={{ mt: 2 }} variant="subtitle2">
                  Tagged on {targets.length}
                </Typography>
                {targets.map((target) => (
                  <Typography
                    key={`${target.kind}-${target.id}`}
                    variant="body2"
                  >
                    {KIND_LABEL[target.kind] ?? target.kind}:{" "}
                    <Link href={targetHref(target)}>{target.label}</Link>
                  </Typography>
                ))}
              </CardContent>
            </Card>
          ))}
        </Box>
      </Container>
    </>
  );
};
