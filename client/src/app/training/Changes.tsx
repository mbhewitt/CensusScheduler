"use client";

import {
  Button,
  Card,
  CardContent,
  Container,
  Link as MuiLink,
  Typography,
} from "@mui/material";
import NextLink from "next/link";
import { useContext } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import type { Course } from "@/components/types/training";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";

interface IChanges {
  pages: { id: number; isNew: boolean; title: string }[];
  since: null | string;
}

export const useChanges = (course: string) => {
  const {
    sessionState: {
      settings: { isAuthenticated },
    },
  } = useContext(SessionContext);
  const { data } = useSWR<IChanges>(
    isAuthenticated ? `/api/training/changes?course=${course}` : null,
    fetcherGet
  );
  return { data, isAuthenticated };
};

// Returning volunteers get this first: what changed since they last finished
// the course. Trainers write the summary (Edit); the list of pages is
// automatic. It is the course's page 0, so it needs no new public route.
export const Changes = ({
  course,
}: {
  course: Pick<Course, "slug" | "title">;
}) => {
  const { data, isAuthenticated } = useChanges(course.slug);
  const year = data?.since?.slice(0, 4);

  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/question-seamless.jpg)",
          backgroundSize: "300px 300px",
        }}
        text={course.title}
      />
      <Container component="main" sx={{ mb: 4 }}>
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Typography component="h2" sx={{ fontWeight: 700, mb: 2 }} variant="h5">
              {year ? `What changed since ${year}` : "What changed"}
            </Typography>
            <EditableContent
              fallbackHtml="<p>No written summary yet.</p>"
              slug={`training.${course.slug}.changes`}
            />
            {!isAuthenticated ? (
              <Typography sx={{ mt: 2 }}>
                Sign in to see which pages changed since you last took this
                course.
              </Typography>
            ) : data && !data.since ? (
              <Typography sx={{ mt: 2 }}>
                We have no earlier completion of this course for you.
              </Typography>
            ) : data && data.pages.length === 0 ? (
              <Typography sx={{ mt: 2 }}>
                No pages have been added or edited since {data.since}.
              </Typography>
            ) : (
              data && (
                <>
                  <Typography sx={{ mt: 2 }}>
                    Pages added or edited since {data.since}:
                  </Typography>
                  <ul>
                    {data.pages.map((p) => (
                      <li key={p.id}>
                        <MuiLink
                          component={NextLink}
                          href={`/training/${course.slug}/${p.id}`}
                        >
                          {p.title}
                        </MuiLink>
                        {p.isNew ? " (new)" : ""}
                      </li>
                    ))}
                  </ul>
                </>
              )
            )}
          </CardContent>
        </Card>
        <Button
          component={NextLink}
          href={`/training/${course.slug}`}
          variant="contained"
        >
          Continue to the course
        </Button>
      </Container>
    </>
  );
};

// on the course page, for returning volunteers only
export const ChangesCallout = ({ course }: { course: string }) => {
  const { data } = useChanges(course);
  if (!data?.since) return null;
  return (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          Welcome back
        </Typography>
        <Typography sx={{ mb: 2 }}>
          You finished this course in {data.since.slice(0, 4)}. Start with what
          has changed since then.
        </Typography>
        <Button
          component={NextLink}
          href={`/training/${course}/0`}
          variant="contained"
        >
          What changed since {data.since.slice(0, 4)}
        </Button>
      </CardContent>
    </Card>
  );
};
