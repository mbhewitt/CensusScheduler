"use client";

import {
  ExpandMore as ExpandMoreIcon,
  OpenInNew as OpenInNewIcon,
  PictureAsPdf as PictureAsPdfIcon,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";

import NextLink from "next/link";
import { useContext, useState } from "react";
import useSWR from "swr";

import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { slugToTrainingCode } from "@/lib/training";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";
import { blocksToHtml } from "@/utils/trainingHtml";
import { AudioClip, VideoLink } from "./TrainingMedia";

// Renders a course exported from Burning Man Hive. Everything referenced here
// lives under /training, so it renders with no network access.

import type {
  Course,
  IBlock,
  ILink,
  INode,
  IQuiz,
} from "@/components/types/training";

// Links that resolve without a network: bundled assets, other courses in this
// app, and mailto: handoffs. Open-web links are shown as muted text rather
// than dead links, since they cannot load from the Census Lab.
const OFFLINE_SAFE = new Set(["asset", "course", "email"]);

const ParagraphLinks = ({ links }: { links: ILink[] }) => {
  // Open-web links work off playa, as they do on Hive (new tab).
  const offPlaya = useIsOnPlaya() === false;
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
      {links.map((link, i) =>
        OFFLINE_SAFE.has(link.kind) ? (
          <Button
            key={i}
            size="small"
            href={link.href}
            {...(link.kind === "course" ? { component: NextLink } : {})}
            sx={{ textTransform: "none" }}
          >
            {link.text || "Open"}
          </Button>
        ) : offPlaya ? (
          <Button
            key={i}
            endIcon={<OpenInNewIcon />}
            href={link.href}
            rel="noopener noreferrer"
            size="small"
            sx={{ textTransform: "none" }}
            target="_blank"
          >
            {link.text || "Open"}
          </Button>
        ) : (
          <Typography key={i} variant="caption" color="text.secondary">
            {link.text} (needs internet)
          </Typography>
        )
      )}
    </Stack>
  );
};

const BlockView = ({ block }: { block: IBlock }) => {
  switch (block.type) {
    case "heading":
      return (
        <Typography
          variant={block.level <= 3 ? "h6" : "subtitle1"}
          sx={{ fontWeight: 700, mt: 2, mb: 1 }}
        >
          {block.text}
        </Typography>
      );

    case "paragraph":
      return (
        <>
          <Typography sx={{ mb: block.links?.length ? 0.5 : 1.5 }}>
            {block.text}
          </Typography>
          {block.links?.length ? <ParagraphLinks links={block.links} /> : null}
        </>
      );

    case "list":
      return (
        <>
          <List
            disablePadding
            sx={{
              listStyle: block.ordered ? "decimal" : "disc",
              pl: 4,
              mb: 1.5,
            }}
          >
            {block.items.map((item, i) => (
              <ListItem
                key={i}
                disablePadding
                sx={{
                  display: "list-item",
                  ...(block.indent?.[i] ? { listStyle: "circle", ml: 3 } : {}),
                }}
              >
                <ListItemText primary={item} />
              </ListItem>
            ))}
          </List>
          {block.links?.length ? <ParagraphLinks links={block.links} /> : null}
        </>
      );

    case "image": {
      const image = (
        <Box
          component="img"
          src={block.src}
          alt={block.alt || (block.href ? "Record training completion" : "")}
          loading="lazy"
          sx={{
            display: "block",
            width: "100%",
            maxWidth: 720,
            height: "auto",
            borderRadius: 1,
            my: 2,
          }}
        />
      );
      // Hive's "record training completion" picture is a link.
      return block.href ? (
        <NextLink href={block.href} prefetch={false}>
          {image}
        </NextLink>
      ) : (
        image
      );
    }

    case "quote":
      return (
        <Box sx={{ borderLeft: 3, borderColor: "primary.main", pl: 2, my: 2 }}>
          <Typography sx={{ fontStyle: "italic" }}>{block.text}</Typography>
        </Box>
      );

    case "table":
      return (
        <Table size="small" sx={{ my: 2 }}>
          <TableBody>
            {block.rows.map((row, r) => (
              <TableRow key={r}>
                {row.map((cell, c) => (
                  <TableCell key={c}>{cell}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );

    // A training manual or shift-lead guide. On Hive these were headings with
    // the PDF living in Google Drive; the file is bundled here instead.
    case "document":
      return (
        <Button
          href={block.href}
          rel="noopener noreferrer"
          startIcon={<PictureAsPdfIcon />}
          target="_blank"
          variant="outlined"
          sx={{ my: 1, justifyContent: "flex-start", textTransform: "none" }}
        >
          {block.title}
          <Typography
            component="span"
            color="text.secondary"
            variant="caption"
            sx={{ ml: 1 }}
          >
            PDF, {block.sizeKb} KB
          </Typography>
        </Button>
      );

    case "audio":
      return <AudioClip src={block.src} title={block.title} />;

    case "video":
      return (
        <VideoLink
          poster={block.poster}
          title={block.title}
          url={block.url}
        />
      );

    default:
      return null;
  }
};

const Blocks = ({ blocks }: { blocks: IBlock[] }) => (
  <>
    {blocks.map((block, i) => (
      <BlockView key={i} block={block} />
    ))}
  </>
);

// #795 4e: trainers edit a lesson/section in place; the Hive export shows
// until a version is published. Quizzes stay as exported.
const EditableBlocks = ({
  blocks,
  slug,
}: {
  blocks: IBlock[];
  slug: string;
}) => (
  <EditableContent fallbackHtml={blocksToHtml(blocks)} slug={slug}>
    <Blocks blocks={blocks} />
  </EditableContent>
);

const Audio = ({ clips }: { clips: INode["audio"] }) =>
  clips.length === 0 ? null : (
    <Stack spacing={1} sx={{ my: 2 }}>
      {clips.map((clip) => (
        <Box key={clip.src}>
          <Typography variant="caption">{clip.name}</Typography>
          <Box
            component="audio"
            controls
            preload="none"
            src={clip.src}
            sx={{ width: "100%" }}
          />
        </Box>
      ))}
    </Stack>
  );

const LessonView = ({ course, lesson }: { course: string; lesson: INode }) => (
  <Box sx={{ mb: 3 }}>
    <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
      {lesson.title}
    </Typography>
    <Audio clips={lesson.audio} />
    <EditableBlocks
      blocks={lesson.blocks}
      slug={`training.${course}.${lesson.id}`}
    />
  </Box>
);

// #817: graded on the server (the answer key never ships). Every answer
// right = passed, which "Record my completion" needs; retries are unlimited.
const QuizView = ({ course, quiz }: { course: string; quiz: IQuiz }) => {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [graded, setGraded] = useState<null | {
    passed: boolean;
    results: Record<number, boolean>;
  }>(null);
  const [failed, setFailed] = useState(false);
  const correctCount = graded
    ? Object.values(graded.results).filter(Boolean).length
    : 0;
  const check = async () => {
    setFailed(false);
    try {
      const res = await fetch("/api/training/quiz", {
        body: JSON.stringify({ answers: picked, course, quizId: quiz.id }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!res.ok) throw new Error();
      setGraded(await res.json());
    } catch {
      setFailed(true);
    }
  };

  return (
    <Card sx={{ my: 2 }}>
      <CardContent>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {quiz.title}
          </Typography>
          <Chip size="small" label={`${quiz.questions.length} questions`} />
        </Stack>

        <Blocks blocks={quiz.blocks} />

        {quiz.questions.map((question, qi) => (
          <Box key={question.id} sx={{ mb: 3 }}>
            <Typography sx={{ fontWeight: 600, mb: 1 }}>
              {qi + 1}. {question.text}
            </Typography>

            {question.image && (
              <Box
                component="img"
                src={question.image}
                alt={question.imageAlt ?? ""}
                loading="lazy"
                sx={{
                  display: "block",
                  width: "100%",
                  maxWidth: 560,
                  height: "auto",
                  mb: 1,
                }}
              />
            )}

            <Stack spacing={1}>
              {question.choices.map((choice) => {
                const isPicked = picked[question.id] === choice.id;
                const reveal = graded !== null && isPicked;
                return (
                  <Button
                    key={choice.id}
                    variant={isPicked ? "contained" : "outlined"}
                    color={
                      reveal
                        ? graded.results[question.id]
                          ? "success"
                          : "error"
                        : "primary"
                    }
                    onClick={() => {
                      setPicked((prev) => ({
                        ...prev,
                        [question.id]: choice.id,
                      }));
                      setGraded(null);
                    }}
                    sx={{ justifyContent: "flex-start", textTransform: "none" }}
                  >
                    {choice.text}
                  </Button>
                );
              })}
            </Stack>
          </Box>
        ))}

        <Divider sx={{ my: 2 }} />
        <Stack direction="row" spacing={2} alignItems="center">
          <Button variant="contained" onClick={check}>
            Check answers
          </Button>
          {graded && (
            <Typography>
              {graded.passed
                ? "Passed: all correct."
                : `${correctCount} of ${quiz.questions.length} correct. Fix the red ones and check again.`}
            </Typography>
          )}
          {failed && (
            <Typography color="error">
              Couldn&apos;t check. Try again.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
};

// Replaces the "record your completion" button that used to link out to the
// volunteering site. `confirmationCode` is op_trainings.code for this course —
// resolve it server-side rather than baking it into the exported JSON, so the
// database stays the single source of truth.
//
// Note: /training/confirmation/[code] confirms on visit, with no second
// click. On a shared lab tablet that means whoever is signed in at that moment
// gets the credit, so this deliberately sits behind its own tap.
const CompletionCta = ({
  code,
  courseTitle,
}: {
  code: string;
  courseTitle: string;
}) => (
  <Card sx={{ my: 3 }}>
    <CardContent>
      <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
        Record your completion of this course
      </Typography>
      <Typography sx={{ mb: 2 }}>
        This marks <strong>{courseTitle}</strong> complete on your volunteer
        account. Make sure you are signed in as yourself before continuing.
      </Typography>
      <Button
        component={NextLink}
        href={`/training/confirmation/${code}`}
        variant="contained"
        size="large"
      >
        Record my completion
      </Button>
    </CardContent>
  </Card>
);

// These pages are public and indexed, so someone can land on any course from a
// search, and on playa a walk-up can pick any course at the Lab. Point them at
// the order: Welcome, then Basics, then their shift's course (per Chipper
// 2026-10-30). Off playa that's on Hive; on playa it's these offline copies.
// A nudge only: nothing is hidden or blocked, since signed-in volunteers may
// have done Basics already.
const CourseOrderBanner = ({
  hiveUrl,
  basicsHiveUrl,
  isRoleCourse,
}: {
  hiveUrl: string;
  basicsHiveUrl?: string | null;
  isRoleCourse: boolean;
}) => {
  const isOnPlaya = useIsOnPlaya();
  const {
    sessionState: {
      settings: { isAuthenticated },
    },
  } = useContext(SessionContext);
  // Signed in: skip the Basics nudge once they've completed it (same check the
  // completion page uses). Signed out or on error, keep nudging.
  const basicsCode = slugToTrainingCode("basics");
  const { data: basics } = useSWR<{ alreadyConfirmed: boolean }>(
    isRoleCourse && isAuthenticated && basicsCode
      ? `/api/training/confirmation/${basicsCode}`
      : null,
    fetcherGet
  );
  const showBasics = isRoleCourse && !basics?.alreadyConfirmed;

  if (isOnPlaya === undefined || (isOnPlaya && !showBasics)) return null;

  return (
    <Alert severity="info" sx={{ mb: 3 }}>
      <Typography sx={{ mb: 1.5 }}>
        <strong>Doing Census training?</strong>{" "}
        {!isOnPlaya && "Please take it on Burning Man Hive. "}
        {(showBasics || !isRoleCourse) && (
          <>
            If you&apos;re new, start with Census Welcome and Overview, then
            Basics, then the course for the shifts you signed up for. Your
            account checklist shows which ones you&apos;ve already done.
          </>
        )}
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        {showBasics && (
          <Button
            component={isOnPlaya ? NextLink : "a"}
            endIcon={isOnPlaya ? undefined : <OpenInNewIcon />}
            href={isOnPlaya ? "/training/basics" : (basicsHiveUrl ?? hiveUrl)}
            size="large"
            variant="contained"
            {...(isOnPlaya
              ? {}
              : { rel: "noopener noreferrer", target: "_blank" })}
          >
            {isOnPlaya ? "Start with Basics" : "Start with Basics on Hive"}
          </Button>
        )}
        {!isOnPlaya && (
          <Button
            component="a"
            endIcon={<OpenInNewIcon />}
            href={hiveUrl}
            rel="noopener noreferrer"
            size={showBasics ? "medium" : "large"}
            target="_blank"
            variant={showBasics ? "outlined" : "contained"}
          >
            Open this course on Hive
          </Button>
        )}
      </Stack>
    </Alert>
  );
};

export const TrainingCourse = ({
  course,
  confirmationCode,
  basicsHiveUrl,
  isRoleCourse = false,
}: {
  course: Course;
  confirmationCode?: string;
  basicsHiveUrl?: string | null;
  isRoleCourse?: boolean;
}) => (
  <>
    <Hero
      imageStyles={{
        backgroundImage: "url(/banners/question-seamless.jpg)",
        backgroundSize: "300px 300px",
      }}
      text={course.title}
    />

    <Container component="main">
      {course.sourceUrl && (
        <CourseOrderBanner
          hiveUrl={course.sourceUrl}
          basicsHiveUrl={basicsHiveUrl}
          isRoleCourse={isRoleCourse}
        />
      )}

      {course.overview && (
        <Box component="section" sx={{ mb: 3 }}>
          <Card>
            <CardContent>
              <EditableBlocks
                blocks={course.overview.blocks}
                slug={`training.${course.slug}.overview`}
              />
            </CardContent>
          </Card>
        </Box>
      )}

      <Box component="section" sx={{ mb: 4 }}>
        {course.sections.map((section) => (
          <Accordion key={section.id} disableGutters defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography sx={{ fontWeight: 700 }}>
                  {section.title}
                </Typography>
                <Chip
                  size="small"
                  label={`${section.lessons.length} lessons`}
                />
              </Stack>
            </AccordionSummary>

            <AccordionDetails>
              <EditableBlocks
                blocks={section.blocks}
                slug={`training.${course.slug}.${section.id}`}
              />
              {section.lessons.map((lesson) => (
                <LessonView
                  course={course.slug}
                  key={lesson.id}
                  lesson={lesson}
                />
              ))}
              {section.quizzes.map((quiz) => (
                <QuizView course={course.slug} key={quiz.id} quiz={quiz} />
              ))}
            </AccordionDetails>
          </Accordion>
        ))}

        {course.ungroupedLessons?.map((lesson) => (
          <Accordion key={lesson.id} disableGutters defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography sx={{ fontWeight: 700 }}>{lesson.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <EditableBlocks
                blocks={lesson.blocks}
                slug={`training.${course.slug}.${lesson.id}`}
              />
            </AccordionDetails>
          </Accordion>
        ))}

        {/* Quizzes hung off the course overview rather than a section — both
            DataBeast quizzes are authored that way in Hive. Without this they
            sit in the JSON and never reach the page. */}
        {course.ungroupedQuizzes?.map((quiz) => (
          <Accordion key={quiz.id} disableGutters>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography sx={{ fontWeight: 700 }}>{quiz.title}</Typography>
                <Chip
                  size="small"
                  label={`${quiz.questions.length} questions`}
                />
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <QuizView course={course.slug} quiz={quiz} />
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>

      {confirmationCode && (
        <Box component="section" sx={{ mb: 4 }}>
          <CompletionCta code={confirmationCode} courseTitle={course.title} />
        </Box>
      )}
    </Container>
  </>
);
