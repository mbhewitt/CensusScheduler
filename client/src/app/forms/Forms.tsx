"use client";

import {
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useContext, useState } from "react";
import useSWR from "swr";

import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type { IForm } from "@/lib/forms";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { SessionContext } from "@/state/session/context";
import { checkIsFormEditor } from "@/utils/checkIsRoleExist";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

// /forms (#844), SuperAdmin / FormEditor (the API enforces it): every yearly
// form; preview drafts (the leadership review), edit, see answers.
export const Forms = () => {
  const {
    developerModeState: { accountType },
  } = useContext(DeveloperModeContext);
  const {
    sessionState: {
      user: { roleList },
    },
  } = useContext(SessionContext);
  const isEditor = checkIsFormEditor(accountType, roleList);
  const { data, error } = useSWR<IForm[]>("/api/forms?all=1", fetcherGet);
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();
  const [draft, setDraft] = useState({
    slug: "vis",
    title: "Volunteer Interest Survey",
    year: String(new Date().getFullYear() + 1),
  });

  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const create = async () => {
    try {
      const { formId } = await fetcherTrigger("/api/forms", {
        arg: { body: { ...draft, year: Number(draft.year) }, method: "POST" },
      });
      router.push(`/forms/${formId}/edit`);
    } catch (err) {
      enqueueSnackbar(<SnackbarText>{(err as Error).message}</SnackbarText>, {
        variant: "error",
      });
    }
  };
  const when = (f: IForm) =>
    [
      f.opensAt && `opens ${f.opensAt.slice(0, 16)}`,
      f.closesAt && `closes ${f.closesAt.slice(0, 16)}`,
    ]
      .filter(Boolean)
      .join(", ") || "no dates";

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/desk-group.jpg)",
          backgroundSize: "cover",
        }}
        text="Forms"
      />
      <Container component="main" sx={{ mb: 6 }}>
        <Table size="small" sx={{ mb: 3 }}>
          <TableHead>
            <TableRow>
              <TableCell>Year</TableCell>
              <TableCell>Form</TableCell>
              <TableCell>Status</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((f) => (
              // a draft is for form editors: nobody else can open it, and
              // Results lists published forms only
              <TableRow key={f.formId}>
                <TableCell>{f.year}</TableCell>
                <TableCell>{f.title}</TableCell>
                <TableCell>
                  {f.status === "draft"
                    ? "Draft"
                    : f.isOpen
                      ? "Open"
                      : "Published, not open"}
                  <Typography color="text.secondary" variant="body2">
                    {when(f)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Stack direction="row" gap={1} flexWrap="wrap">
                    {(isEditor || f.status !== "draft") && (
                      <Button
                        component={Link}
                        href={`/forms/${f.formId}`}
                        size="small"
                      >
                        {f.status === "draft" ? "Preview" : "View"}
                      </Button>
                    )}
                    {isEditor && (
                      <Button
                        component={Link}
                        href={`/forms/${f.formId}/edit`}
                        size="small"
                      >
                        Edit
                      </Button>
                    )}
                    {(isEditor || f.status !== "draft") && (
                      <Button
                        component={Link}
                        href={
                          f.status === "draft"
                            ? `/forms/${f.formId}/answers`
                            : `/results?view=form-${f.formId}`
                        }
                        size="small"
                      >
                        Answers
                      </Button>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!data.length && (
              <TableRow>
                <TableCell colSpan={4}>No forms yet.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {isEditor && (
          <Card>
            <CardContent>
              <Typography component="h2" sx={{ mb: 1 }} variant="h6">
                New form
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
                Starts as a draft. If there&apos;s an earlier year with the same
                short name, its questions are copied in.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} gap={2}>
                <TextField
                  label="Short name"
                  onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                  size="small"
                  value={draft.slug}
                />
                <TextField
                  label="Year"
                  onChange={(e) => setDraft({ ...draft, year: e.target.value })}
                  size="small"
                  type="number"
                  value={draft.year}
                />
                <TextField
                  fullWidth
                  label="Title"
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                  size="small"
                  value={draft.title}
                />
                <Button onClick={create} variant="contained">
                  Create
                </Button>
              </Stack>
            </CardContent>
          </Card>
        )}
      </Container>
    </>
  );
};
