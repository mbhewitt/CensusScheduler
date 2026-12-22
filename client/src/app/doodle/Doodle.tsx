"use client";

import { Delete as DeleteIcon } from "@mui/icons-material";
import {
  Backdrop,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Stack,
  useTheme,
  Typography,
} from "@mui/material";
import { useSnackbar } from "notistack";
import { useEffect, useRef, useState } from "react";
import { CirclePicker } from "react-color";
import { io } from "socket.io-client";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { EditableContent } from "@/components/content/EditableContent";
import { ErrorPage } from "@/components/general/ErrorPage";
import { SnackbarText } from "@/components/general/SnackbarText";
import { useConfirm } from "@/components/general/useConfirm";
import type { IReqDoodle, IResDoodle } from "@/components/types/doodle";
import {
  CLEAR_CANVAS_REQ,
  CLEAR_CANVAS_RES,
  COLOR_BURNING_MAN_BROWN,
  COLOR_CENSUS_PINK,
  DOODLE_HEIGHT,
  DOODLE_WIDTH,
  DRAW_MOVE_REQ,
  DRAW_MOVE_RES,
} from "@/constants";
import { fetcherGet, fetcherTrigger } from "@/utils/fetcher";

const socket = io();

// A picture drawn on the board, scaled down if it is bigger (ones saved before
// the board had one size were as big as the screen that saved them).
const paint = (canvas: HTMLCanvasElement | null, image: HTMLImageElement) => {
  const scale = Math.min(
    1,
    DOODLE_WIDTH / image.width,
    DOODLE_HEIGHT / image.height
  );
  canvas
    ?.getContext("2d")
    ?.drawImage(image, 0, 0, image.width * scale, image.height * scale);
};

export const Doodle = () => {
  // state
  // ------------------------------------------------------------
  const [isFetched, setIsFetched] = useState(false);
  const [color, setColor] = useState(COLOR_BURNING_MAN_BROWN);
  const [isPointerDown, setIsPointerDown] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResDoodle;
    error: Error | undefined;
  } = useSWR(isFetched ? null : "/api/doodle", fetcherGet);
  const { trigger } = useSWRMutation("/api/doodle", fetcherTrigger);

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();
  const { confirm, confirmDialog } = useConfirm();

  // side effects
  // ------------------------------------------------------------
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // a stroke since the last save: merely passing over the board saves nothing
  const hasStroke = useRef(false);
  const canvasValue = canvasRef.current;
  const canvasContext = canvasValue?.getContext("2d");

  const clearCanvas = () => {
    const canvasValue = canvasRef.current;
    const canvasContext = canvasValue?.getContext("2d");

    if (canvasValue && canvasContext) {
      canvasContext.clearRect(0, 0, canvasValue.width, canvasValue.height);
    }
  };

  useEffect(() => {
    if (data && !isFetched) {
      const imageNew = new Image();
      // drawing starts once the saved picture is on the board, so that a save
      // can never leave it out
      const done = () => setIsFetched(true);

      imageNew.onload = () => {
        paint(canvasRef.current, imageNew);
        done();
      };
      imageNew.onerror = done; // nothing drawn yet
      imageNew.src = data.imageUrl;
    }
  }, [data, isFetched]);
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const getPointerPositionOnCanvas = (event: any) => {
      const { clientX, clientY } = event.touches?.[0] ?? event;
      const { height, left, top, width } = event.target.getBoundingClientRect();
      // the board is shown scaled: from screen pixels to the picture's own
      const canvasX = ((clientX - left) * DOODLE_WIDTH) / width;
      const canvasY = ((clientY - top) * DOODLE_HEIGHT) / height;

      return { x: canvasX, y: canvasY };
    };
    const handleDrawStart = (event: MouseEvent | TouchEvent) => {
      if (canvasContext) {
        event.preventDefault();

        canvasContext.lineCap = "round";
        canvasContext.lineJoin = "round";
        canvasContext.lineWidth = 10;
        canvasContext.strokeStyle = color;
        canvasContext.beginPath();

        setIsPointerDown(true);
      }
    };
    const handleDrawMove = (event: MouseEvent | TouchEvent) => {
      if (canvasContext) {
        event.preventDefault();

        if (isPointerDown) {
          const pointerPos = getPointerPositionOnCanvas(event);

          canvasContext.lineTo(pointerPos.x, pointerPos.y);
          canvasContext.stroke();
          hasStroke.current = true;
        }
      }
    };
    const handleDrawEnd = async (event: MouseEvent | TouchEvent) => {
      if (canvasValue) {
        event.preventDefault();

        setIsPointerDown(false);
        if (!hasStroke.current) return;
        hasStroke.current = false;

        try {
          const body: IReqDoodle = { imageUrl: canvasValue.toDataURL() };

          // update database
          await trigger({ body, method: "PATCH" });
          // emit event
          socket.emit(DRAW_MOVE_REQ, {
            imageUrl: canvasValue.toDataURL(),
          });
        } catch (error) {
          if (error instanceof Error) {
            enqueueSnackbar(
              <SnackbarText>
                <strong>{error.message}</strong>
              </SnackbarText>,
              {
                persist: true,
                variant: "error",
              }
            );
          }

          throw error;
        }
      }
    };

    // add event listeners
    if (canvasValue) {
      canvasValue.addEventListener("mousedown", handleDrawStart);
      canvasValue.addEventListener("mousemove", handleDrawMove);
      canvasValue.addEventListener("mouseup", handleDrawEnd);
      canvasValue.addEventListener("mouseout", handleDrawEnd);
      canvasValue.addEventListener("touchstart", handleDrawStart);
      canvasValue.addEventListener("touchmove", handleDrawMove);
      canvasValue.addEventListener("touchend", handleDrawEnd);
    }

    // clean up event listeners
    return () => {
      if (canvasValue) {
        canvasValue.removeEventListener("mousedown", handleDrawStart);
        canvasValue.removeEventListener("mousemove", handleDrawMove);
        canvasValue.removeEventListener("mouseup", handleDrawEnd);
        canvasValue.removeEventListener("mouseout", handleDrawEnd);
        canvasValue.removeEventListener("touchstart", handleDrawStart);
        canvasValue.removeEventListener("touchmove", handleDrawMove);
        canvasValue.removeEventListener("touchend", handleDrawEnd);
      }
    };
  }, [
    canvasContext,
    canvasValue,
    color,
    enqueueSnackbar,
    isPointerDown,
    trigger,
  ]);

  // listen for socket events
  useEffect(() => {
    (async () => {
      try {
        await fetch("/api/socket");

        socket.on(DRAW_MOVE_RES, ({ imageUrl: imageSocketUrl }) => {
          const canvas = canvasRef.current;
          const canvasContext = canvas?.getContext("2d");

          if (canvasContext) {
            const imageSocketNew = new Image();

            imageSocketNew.src = imageSocketUrl;
            imageSocketNew.onload = () => paint(canvas, imageSocketNew);
          }
        });
        socket.on(CLEAR_CANVAS_RES, clearCanvas);
      } catch (error) {
        if (error instanceof Error) {
          enqueueSnackbar(
            <SnackbarText>
              <strong>{error.message}</strong>
            </SnackbarText>,
            {
              persist: true,
              variant: "error",
            }
          );
        }

        throw error;
      }
    })();
  }, [enqueueSnackbar]);

  // logic
  // ------------------------------------------------------------
  const clearForEveryone = async () => {
    try {
      const canvas = canvasRef.current;

      if (canvas) {
        // clear first: what is saved is what comes back on reload
        clearCanvas();
        const body: IReqDoodle = { imageUrl: canvas.toDataURL() };

        // update database
        await trigger({ body, method: "PATCH" });
        // emit event
        socket.emit(CLEAR_CANVAS_REQ);
      }
    } catch (error) {
      if (error instanceof Error) {
        enqueueSnackbar(
          <SnackbarText>
            <strong>{error.message}</strong>
          </SnackbarText>,
          {
            persist: true,
            variant: "error",
          }
        );
      }

      throw error;
    }
  };

  if (error) return <ErrorPage />;

  // render
  // ------------------------------------------------------------
  const colorList = [
    COLOR_BURNING_MAN_BROWN,
    COLOR_CENSUS_PINK,
    "#f44336",
    "#e91e63",
    "#9c27b0",
    "#673ab7",
    "#3f51b5",
    "#2196f3",
    "#03a9f4",
    "#00bcd4",
    "#009688",
    "#4caf50",
    "#8bc34a",
    "#cddc39",
    "#ffeb3b",
    "#ffc107",
    "#ff9800",
    "#ff5722",
    "#795548",
    "#607d8b",
  ];

  return (
    <>
      <Container
        component="main"
        sx={{
          display: "flex",
          flexDirection: "column",
          mt: 3,
        }}
      >
        <Box
          component="section"
          sx={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
          }}
        >
          <Typography component="h1" variant="h4">
            Doodle
          </Typography>
          <EditableContent
            fallbackHtml="<p>A drawing board everyone signed in shares. What you draw, others see.</p>"
            slug="doodle.intro"
          />
          <Box sx={{ mb: 1 }}>
            <canvas
              height={DOODLE_HEIGHT}
              ref={canvasRef}
              style={{
                aspectRatio: `${DOODLE_WIDTH} / ${DOODLE_HEIGHT}`,
                background: theme.palette.common.white,
                borderRadius: "4px",
                display: "block",
                margin: "0 auto",
                maxWidth: `calc(60vh * ${DOODLE_WIDTH / DOODLE_HEIGHT})`,
                touchAction: "none",
                width: "100%",
              }}
              width={DOODLE_WIDTH}
            />
          </Box>
          <Card>
            <CardContent>
              <Stack
                alignItems="flex-end"
                direction="row"
                justifyContent="space-between"
              >
                <CirclePicker
                  color={color}
                  colors={colorList}
                  onChangeComplete={(event) => setColor(event.hex)}
                  width="420px"
                />
                <Button
                  onClick={() =>
                    confirm({
                      body: "The drawing is erased for everyone and can't be brought back.",
                      confirmLabel: "Clear drawing",
                      onConfirm: clearForEveryone,
                      title: "Clear the drawing?",
                    })
                  }
                  type="button"
                  startIcon={<DeleteIcon />}
                  variant="contained"
                >
                  Clear
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Box>
      </Container>

      {confirmDialog}

      <Backdrop sx={{ zIndex: theme.zIndex.drawer + 1 }} open={!isFetched}>
        <CircularProgress color="secondary" />
      </Backdrop>
    </>
  );
};
