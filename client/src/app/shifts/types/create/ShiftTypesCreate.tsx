"use client";

import {
  Close as CloseIcon,
  EventAvailable as EventAvailableIcon,
  EventNote as EventNoteIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardActions,
  CircularProgress,
  Container,
  Typography,
  useTheme,
} from "@mui/material";
import dayjs from "dayjs";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { SubmitHandler, useFieldArray, useForm } from "react-hook-form";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import { IFormValues } from "@/app/shifts/types/type";
import {
  defaultValues,
  processInformation,
  processTimeList,
  ShiftTypesForm,
} from "@/app/shifts/types/type/ShiftTypesForm";
import { BreadcrumbsNav } from "@/components/general/BreadcrumbsNav";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import type {
  IReqShiftTypeItem,
  IResShiftTypeDefaults,
} from "@/components/types/shifts/types";
import { DRAFT_SAVED, fetcherGet, fetcherTrigger } from "@/utils/fetcher";

export const ShiftTypesCreate = () => {
  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data: dataDefaults,
    error: errorDefaults,
  }: {
    data: IResShiftTypeDefaults;
    error: Error | undefined;
  } = useSWR("/api/shifts/types/defaults", fetcherGet);
  const { isMutating, trigger } = useSWRMutation(
    "/api/shifts/types",
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const {
    clearErrors,
    control,
    formState: { errors },
    getValues,
    handleSubmit,
    setError,
    setValue,
    watch,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });
  const {
    fields: timeFields,
    remove: timeRemove,
    replace: timeReplace,
  } = useFieldArray({
    control,
    name: "timeList",
  });
  const {
    fields: timePositionListAddFields,
    replace: timePositionListAddReplace,
  } = useFieldArray({
    control,
    name: "timeAdd.positionList",
  });
  const {
    fields: positionFields,
    remove: positionRemove,
    replace: positionReplace,
  } = useFieldArray({
    control,
    name: "positionList",
  });
  const router = useRouter();
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();
  dayjs.extend(isSameOrAfter);
  dayjs.extend(isSameOrBefore);

  // logic
  // ------------------------------------------------------------
  if (errorDefaults) return <ErrorPage />;
  if (!dataDefaults) return <Loading />;

  const handlePositionRemove = (
    index: number,
    name: string,
    positionId: number
  ) => {
    const others = (p: { positionId: number }) => p.positionId !== positionId;
    positionRemove(index);
    // by id, not by row: the position list is sorted and these are not (#1057)
    timePositionListAddReplace(timePositionListAddFields.filter(others));
    timeReplace(
      timeFields.map((time) => ({
        ...time,
        positionList: time.positionList.filter(others),
      }))
    );

    enqueueSnackbar(
      <SnackbarText>
        <strong>{name}</strong> position has been removed
      </SnackbarText>,
      {
        variant: "success",
      }
    );
  };
  const handleTimeRemove = (index: number, name: string) => {
    timeRemove(index);
    enqueueSnackbar(
      <SnackbarText>
        <strong>{name}</strong> time has been removed
      </SnackbarText>,
      {
        variant: "success",
      }
    );
  };

  // form submission
  // ------------------------------------------------------------
  const onSubmit: SubmitHandler<IFormValues> = async (formValues) => {
    try {
      const information = processInformation(dataDefaults, formValues);
      const timeList = processTimeList(formValues);
      const body: IReqShiftTypeItem = {
        information,
        timeList,
      };

      // update database
      await trigger({
        body,
        draft: {
          before: null,
          label: `New shift type "${formValues.information.name}"`,
        },
        method: "POST",
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            <strong>{formValues.information.name}</strong>
          </strong>{" "}
          type {DRAFT_SAVED}
        </SnackbarText>,
        {
          variant: "success",
        }
      );

      // route to types page
      router.push("/shifts/types");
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

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundColor: theme.palette.primary.light,
          backgroundImage: `linear-gradient(${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
        }}
        text="Create shift type"
      />
      <Container component="main">
        <Box component="section">
          <BreadcrumbsNav>
            <Link href="/shifts/types">
              <Typography
                sx={{
                  alignItems: "center",
                  display: "flex",
                }}
              >
                <EventNoteIcon sx={{ mr: 0.5 }} />
                Shift types
              </Typography>
            </Link>
            <Typography
              sx={{
                alignItems: "center",
                display: "flex",
              }}
            >
              <EventAvailableIcon sx={{ mr: 0.5 }} />
              Create shift type
            </Typography>
          </BreadcrumbsNav>
        </Box>
        <Box component="section">
          {/* noValidate so react-hook-form surfaces required-field errors
              instead of native HTML5 validation silently blocking submit (#533) */}
          <form autoComplete="off" noValidate onSubmit={handleSubmit(onSubmit)}>
            <ShiftTypesForm
              clearErrors={clearErrors}
              control={control}
              dataDefaults={dataDefaults}
              errors={errors}
              getValues={getValues}
              handlePositionRemove={handlePositionRemove}
              handleTimeRemove={handleTimeRemove}
              positionFields={positionFields}
              positionReplace={positionReplace}
              setError={setError}
              setValue={setValue}
              timeFields={timeFields}
              timePositionListAddReplace={timePositionListAddReplace}
              timePositionListAddFields={timePositionListAddFields}
              timeRemove={timeRemove}
              timeReplace={timeReplace}
              typeName={defaultValues.information.name}
              watch={watch}
            />

            {/* actions */}
            <Card>
              <CardActions
                sx={{
                  justifyContent: "flex-end",
                  p: 2,
                }}
              >
                <Button
                  disabled={isMutating}
                  startIcon={<CloseIcon />}
                  onClick={() => {
                    router.push("/shifts/types");
                  }}
                  type="button"
                  variant="outlined"
                >
                  Cancel
                </Button>
                <Button
                  disabled={Object.keys(errors).length > 0 || isMutating}
                  startIcon={
                    isMutating ? (
                      <CircularProgress size="1rem" />
                    ) : (
                      <EventAvailableIcon />
                    )
                  }
                  type="submit"
                  variant="contained"
                >
                  Create shift type
                </Button>
              </CardActions>
            </Card>
          </form>
        </Box>
      </Container>
    </>
  );
};
