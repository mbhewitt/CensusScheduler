"use client";

import {
  CheckCircle as CheckCircleIcon,
  ExpandMore as ExpandMoreIcon,
  Lock as LockIcon,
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
  Link as MuiLink,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";

import NextLink from "next/link";
import { useContext, useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { PocketCard } from "@/app/training/PocketCard";
import { ProgressMap } from "@/app/training/ProgressMap";
import {
  CheckQuestion,
  loadMissed,
  recordCheck,
} from "@/app/training/QuickCheck";
import { Scenario } from "@/app/training/Scenario";
import { EditableContent } from "@/components/content/EditableContent";
import { Hero } from "@/components/layout/Hero";
import { useIsOnPlaya } from "@/hooks/useIsOnPlaya";
import { useTrainingProgress } from "@/hooks/useTrainingProgress";
import { slugToTrainingCode } from "@/lib/training";
import { dueAgain, type TrainingCheck } from "@/lib/trainingChecks";
import {
  firstOpen,
  isOpen,
  minutesLeft,
  type TrainingPage,
} from "@/lib/trainingPages";
import { SessionContext } from "@/state/session/context";
import { fetcherGet } from "@/utils/fetcher";
import { blocksToHtml } from "@/utils/trainingHtml";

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

const ParagraphLinks = ({ links }: { links: ILink[] }) => (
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
      ) : (
        <Typography key={i} variant="caption" color="text.secondary">
          {link.text} (needs internet)
        </Typography>
      )
    )}
  </Stack>
);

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
        <List
          disablePadding
          sx={{ listStyle: block.ordered ? "decimal" : "disc", pl: 4, mb: 1.5 }}
        >
          {block.items.map((item, i) => (
            <ListItem key={i} disablePadding sx={{ display: "list-item" }}>
              <ListItemText primary={item} />
            </ListItem>
          ))}
        </List>
      );

    case "image":
      return (
        <Box
          component="img"
          src={block.src}
          alt={block.alt}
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

    case "quote":
      return (
        <Box sx={{ borderLeft: 3, borderColor: "primary.main", pl: 2, my: 2 }}>
          <Typography sx={{ fontStyle: "italic" }}>{block.text}</Typography>
        </Box>
      );

    case "scenario":
      return <Scenario {...block} />;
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
            aria-label={clip.name}
            component="audio"
            controls
            preload="none"
            src={clip.src}
            sx={{ width: "100%" }}
          />
          {clip.transcript && (
            <Box component="details">
              <Box component="summary" sx={{ cursor: "pointer" }}>
                Read the transcript: {clip.name}
              </Box>
              <Typography sx={{ mt: 1 }} variant="body2">
                {clip.transcript}
              </Typography>
              <Typography color="text.secondary" variant="caption">
                Written out by machine from the recording.
              </Typography>
            </Box>
          )}
        </Box>
      ))}
    </Stack>
  );

// #817: graded on the server (the answer key never ships). Every answer
// right = passed, which "Record my completion" needs; retries are unlimited.
const QuizView = ({
  course,
  onPassed,
  quiz,
}: {
  course: string;
  onPassed?: () => void;
  quiz: IQuiz;
}) => {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [graded, setGraded] = useState<null | {
    passed: boolean;
    results: Record<number, boolean>;
    why?: Record<number, string>;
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
      const result = await res.json();
      setGraded(result);
      if (result.passed) onPassed?.();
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
                alt=""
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
            {graded?.why?.[question.id] && (
              <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
                {graded.why[question.id]}
              </Typography>
            )}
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

type OutlinePage = Omit<TrainingPage, "audio" | "blocks" | "quiz">;

const pageHref = (course: string, id: number) => `/training/${course}/${id}`;

// #954: the course page is Hive's outline. Each row opens one page; rows open
// in order as the one before is read (or its quiz passed). Finished rows get
// a check; a volunteer who already holds the course's training role has
// everything open as a reference.
export const TrainingCourse = ({
  course,
  pages,
  confirmationCode,
  basicsHiveUrl,
  isRoleCourse = false,
  cardHtml = "",
}: {
  course: Pick<Course, "slug" | "sourceUrl" | "title">;
  pages: OutlinePage[];
  confirmationCode?: string;
  basicsHiveUrl?: string | null;
  isRoleCourse?: boolean;
  cardHtml?: string; // the pocket card, if any
}) => {
  const { completed, done, loaded } = useTrainingProgress(course.slug);
  const open = (i: number) =>
    completed || isOpen(pages as TrainingPage[], done, i);
  const allDone = firstOpen(pages as TrainingPage[], done) === -1;
  // sections in order, each with its rows; null = rows outside any section
  const groups: { rows: [OutlinePage, number][]; title: null | string }[] = [];
  pages.forEach((p, i) => {
    const last = groups[groups.length - 1];
    if (last && last.title === p.section && p.section !== null)
      last.rows.push([p, i]);
    else groups.push({ rows: [[p, i]], title: p.section });
  });

  const Row = ({ page, index }: { page: OutlinePage; index: number }) => {
    const isDone = done.has(page.id);
    const unlocked = loaded && open(index);
    return (
      <ListItemButton
        component={unlocked ? NextLink : "div"}
        disabled={!unlocked}
        href={unlocked ? pageHref(course.slug, page.id) : undefined}
        sx={{ borderRadius: 2, gap: 2, py: 1.5 }}
      >
        {page.image && (
          <Box
            alt=""
            component="img"
            loading="lazy"
            src={page.image}
            sx={{
              borderRadius: 2,
              flexShrink: 0,
              height: 56,
              objectFit: "cover",
              width: 96,
            }}
          />
        )}
        <ListItemText
          primary={page.title}
          secondary={
            page.kind === "quiz"
              ? "Quiz"
              : page.kind === "overview"
                ? "Overview"
                : null
          }
        />
        {isDone ? (
          <CheckCircleIcon color="success" titleAccess="Done" />
        ) : loaded && !unlocked ? (
          <LockIcon color="disabled" titleAccess="Locked" />
        ) : null}
      </ListItemButton>
    );
  };

  return (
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

        {loaded && (
          <ProgressMap
            completed={completed}
            course={course.slug}
            done={done}
            pages={pages}
          />
        )}

        <Box component="section" sx={{ mb: 4 }}>
          {groups.map((g) =>
            g.title === null ? (
              <Card key={g.rows[0][0].id} sx={{ mb: 2 }}>
                <List disablePadding>
                  {g.rows.map(([p, i]) => (
                    <Row index={i} key={p.id} page={p} />
                  ))}
                </List>
              </Card>
            ) : (
              <Accordion
                defaultExpanded
                disableGutters
                key={g.rows[0][0].id}
                sx={{ mb: 2 }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontWeight: 700 }}>{g.title}</Typography>
                    <Chip
                      size="small"
                      label={`${g.rows.filter(([p]) => done.has(p.id)).length} of ${g.rows.length}`}
                    />
                  </Stack>
                </AccordionSummary>
                <AccordionDetails sx={{ p: 0 }}>
                  <List disablePadding>
                    {g.rows.map(([p, i]) => (
                      <Row index={i} key={p.id} page={p} />
                    ))}
                  </List>
                </AccordionDetails>
              </Accordion>
            )
          )}
        </Box>

        {confirmationCode && allDone && !completed && (
          <Box component="section" sx={{ mb: 4 }}>
            <CompletionCta code={confirmationCode} courseTitle={course.title} />
          </Box>
        )}

        {cardHtml && (
          <PocketCard html={cardHtml} slug={course.slug} title={course.title} />
        )}
      </Container>
    </>
  );
};

// #954: one page of a course, with Back / Next. Reaching the bottom marks it
// read, which opens Next; a quiz page opens Next once passed. Quick checks on
// a page are answered (right or wrong) before it counts as read.
export const TrainingPageView = ({
  checks,
  confirmationCode,
  course,
  index,
  page,
  pages,
}: {
  checks: TrainingCheck[]; // the course's, placed by page
  confirmationCode?: string;
  course: Pick<Course, "slug" | "title">;
  index: number;
  page: TrainingPage;
  pages: OutlinePage[];
}) => {
  const { completed, done, loaded, markDone } = useTrainingProgress(
    course.slug
  );
  const bottom = useRef<HTMLDivElement>(null);
  const unlocked = completed || isOpen(pages as TrainingPage[], done, index);
  const isDone = done.has(page.id);

  const own = checks.filter((c) => c.after === page.id);
  const {
    sessionState: {
      user: { shiftboardId },
    },
  } = useContext(SessionContext);
  // per person: Lab tablets are shared
  const memory = `${course.slug}:${shiftboardId || 0}`;
  const [answered, setAnswered] = useState<number[]>([]);
  const checksLeft = own.some((c) => !answered.includes(c.id));
  const [atBottom, setAtBottom] = useState(false);
  // missed earlier and due again; fixed for this visit so answers stay on screen
  const [againIds, setAgainIds] = useState<number[]>([]);
  useEffect(() => {
    const here = new Set([
      ...checks.filter((c) => c.after === page.id).map((c) => c.id),
      ...(page.quiz?.questions.map((q) => q.id) ?? []),
    ]);
    setAgainIds(
      dueAgain(loadMissed(memory), index, pages.length - 1, here)
    );
  }, [checks, memory, index, page.id, page.quiz, pages.length]);
  const again = againIds.flatMap((id) => checks.filter((c) => c.id === id));
  const isLast = index === pages.length - 1;

  useEffect(() => {
    if (!loaded || !unlocked || page.kind === "quiz") return;
    const el = bottom.current;
    if (!el) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setAtBottom(true);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [loaded, unlocked, page.id, page.kind]);
  useEffect(() => {
    if (atBottom && !checksLeft && !isDone) markDone(page.id);
  }, [atBottom, checksLeft, isDone, page.id, markDone]);

  const onResult = (id: number) => (correct: boolean | null) => {
    if (correct !== null) recordCheck(memory, id, correct, index);
    setAnswered((a) => [...a, id]);
  };
  const question = (check: TrainingCheck, from?: string) => (
    <CheckQuestion
      canRetry={isLast}
      course={course.slug}
      from={from}
      key={check.id}
      onResult={onResult(check.id)}
      question={check}
    />
  );

  const prev = pages[index - 1];
  const next = pages[index + 1];
  const first = firstOpen(pages as TrainingPage[], done);
  const outline = `/training/${course.slug}`;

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
        <Stack direction="row" justifyContent="space-between" sx={{ mb: 2 }}>
          <Button component={NextLink} href={outline}>
            All pages
          </Button>
          <Typography color="text.secondary" sx={{ alignSelf: "center" }}>
            Page {index + 1} of {pages.length}
            {loaded && !completed && minutesLeft(pages, done)}
          </Typography>
        </Stack>

        {!loaded ? null : !unlocked ? (
          <Alert severity="info">
            Read the earlier pages first.{" "}
            {first >= 0 && (
              <MuiLink
                component={NextLink}
                href={pageHref(course.slug, pages[first].id)}
              >
                Go to {pages[first].title}
              </MuiLink>
            )}
          </Alert>
        ) : (
          <Card>
            <CardContent>
              <Typography
                component="h2"
                variant="h5"
                sx={{ fontWeight: 700, mb: 2 }}
              >
                {page.title}
              </Typography>
              <Audio clips={page.audio} />
              {page.quiz ? (
                <QuizView
                  course={course.slug}
                  onPassed={() => markDone(page.id, { quiz: true })}
                  quiz={page.quiz}
                />
              ) : (
                <EditableBlocks blocks={page.blocks} slug={page.contentSlug} />
              )}
              <Box ref={bottom} sx={{ height: 1 }} />
              {own.length + again.length > 0 && (
                <Box
                  aria-labelledby="quick-check"
                  component="section"
                  sx={{ borderTop: 1, borderColor: "divider", mt: 3, pt: 2 }}
                >
                  <Typography component="h3" id="quick-check" variant="h6">
                    Quick check
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    Answer from memory. A wrong answer costs nothing: it comes
                    back later so it sticks.
                  </Typography>
                  {own.map((c) => question(c))}
                  {again.length > 0 && (
                    <Typography sx={{ fontWeight: 700, mt: 3 }}>
                      One more look
                    </Typography>
                  )}
                  {again.map((c) =>
                    question(c, pages.find((p) => p.id === c.after)?.title)
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        )}

        {loaded && unlocked && !isDone && !completed && checksLeft && (
          <Typography color="text.secondary" sx={{ mt: 2, textAlign: "right" }}>
            Answer the quick check to go on.
          </Typography>
        )}
        {loaded && unlocked && (
          <Stack direction="row" justifyContent="space-between" sx={{ mt: 2 }}>
            {prev ? (
              <Button
                component={NextLink}
                href={pageHref(course.slug, prev.id)}
              >
                Back
              </Button>
            ) : (
              <span />
            )}
            {next ? (
              <Button
                component={NextLink}
                disabled={!(completed || isDone)}
                href={pageHref(course.slug, next.id)}
                variant="contained"
              >
                Next
              </Button>
            ) : (
              <Button component={NextLink} href={outline} variant="contained">
                Back to the course
              </Button>
            )}
          </Stack>
        )}
        {!next &&
          confirmationCode &&
          !completed &&
          firstOpen(pages as TrainingPage[], done) === -1 && (
            <CompletionCta code={confirmationCode} courseTitle={course.title} />
          )}
      </Container>
    </>
  );
};
