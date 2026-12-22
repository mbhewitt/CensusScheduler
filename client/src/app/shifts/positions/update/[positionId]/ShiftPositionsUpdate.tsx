"use client";

import {
  Close as CloseIcon,
  Edit as EditIcon,
  Group as GroupIcon,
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import useSWR from "swr";
import useSWRMutation from "swr/mutation";

import {
  defaultValues,
  findList,
  IFormValues,
  ShiftPositionsForm,
} from "@/app/shifts/positions/ShiftPositionsForm";
import { BreadcrumbsNav } from "@/components/general/BreadcrumbsNav";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import { DraftBanner } from "@/components/drafts/DraftBanner";
import type {
  IReqShiftPositionItem,
  IResShiftPositionDefaults,
  IResShiftPositionItem,
} from "@/components/types/shifts/positions";
import { DRAFT_SAVED, fetcherGet, fetcherTrigger } from "@/utils/fetcher";

interface IShiftPositionsUpdateProps {
  positionId: string;
}

export const ShiftPositionsUpdate = ({
  positionId,
}: IShiftPositionsUpdateProps) => {
  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const router = useRouter();
  const {
    data: dataDefaults,
    error: errorDefaults,
  }: {
    data: IResShiftPositionDefaults;
    error: Error | undefined;
  } = useSWR("/api/shifts/positions/defaults", fetcherGet);
  const {
    data: dataCurrent,
    error: errorCurrent,
  }: {
    data: IResShiftPositionItem;
    error: Error | undefined;
  } = useSWR(`/api/shifts/positions/${positionId}`, fetcherGet);
  const { isMutating, trigger } = useSWRMutation(
    `/api/shifts/positions/${positionId}`,
    fetcherTrigger
  );

  // other hooks
  // ------------------------------------------------------------
  const {
    control,
    formState: { defaultValues: defaultValuesLoaded, errors },
    handleSubmit,
    reset,
  } = useForm({
    defaultValues,
    mode: "onBlur",
  });
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    if (dataCurrent) {
      const {
        critical,
        details,
        endTimeOffset,
        lead,
        name,
        prerequisite: { name: prerequisiteName },
        role: { name: roleName },
        hiddenRole: { name: hiddenRoleName },
        startTimeOffset,
        grantRoleIds,
        enrollPositionId,
        noSignup,
      } = dataCurrent;

      reset({
        critical,
        details,
        endTimeOffset,
        lead,
        name,
        prerequisite: { name: prerequisiteName },
        role: { name: roleName },
        hiddenRole: { name: hiddenRoleName },
        startTimeOffset,
        grantRoleIds,
        enrollPositionId: enrollPositionId ?? "",
        noSignup,
      });
    }
  }, [dataCurrent, reset]);

  // logic
  // ------------------------------------------------------------
  if (errorDefaults || errorCurrent) return <ErrorPage />;
  if (!dataDefaults || !dataCurrent) return <Loading />;

  // form submission
  // ------------------------------------------------------------
  const onSubmit: SubmitHandler<IFormValues> = async (formValues) => {
    try {
      const bodyOf = (v: IFormValues): IReqShiftPositionItem => {
        const [prerequisiteIdFound, roleIdFound, hiddenRoleIdFound] = findList(
          dataDefaults,
          v
        );
        return {
          critical: v.critical,
          details: v.details,
          endTimeOffset: v.endTimeOffset,
          lead: v.lead,
          noSignup: v.noSignup,
          name: v.name,
          prerequisite: {
            id: prerequisiteIdFound,
          },
          role: {
            id: roleIdFound,
          },
          hiddenRole: {
            id: hiddenRoleIdFound,
          },
          startTimeOffset: v.startTimeOffset,
          grantRoleIds: v.grantRoleIds,
          enrollPositionId: v.enrollPositionId || null,
        };
      };
      const body = bodyOf(formValues);

      // update database
      await trigger({
        body,
        draft: {
          before: bodyOf(defaultValuesLoaded as IFormValues),
          label: `Position "${dataCurrent.name}"`,
        },
        method: "PATCH",
      });

      enqueueSnackbar(
        <SnackbarText>
          <strong>
            <strong>{formValues.name}</strong>
          </strong>{" "}
          shift position {DRAFT_SAVED}
        </SnackbarText>,
        {
          variant: "success",
        }
      );
      // route to positions page
      router.push("/shifts/positions");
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
        text="Update shift position"
      />
      <Container component="main">
        <DraftBanner prefix={`/api/shifts/positions/${positionId}`} />
        <Box component="section">
          <BreadcrumbsNav>
            <Link href="/shifts/positions">
              <Typography
                sx={{
                  alignItems: "center",
                  display: "flex",
                }}
              >
                <GroupIcon sx={{ mr: 0.5 }} />
                Shift positions
              </Typography>
            </Link>
            <Typography
              sx={{
                alignItems: "center",
                display: "flex",
              }}
            >
              <EditIcon sx={{ mr: 0.5 }} />
              Update shift position
            </Typography>
          </BreadcrumbsNav>
        </Box>
        <Box component="section">
          <form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
            <ShiftPositionsForm
              control={control}
              dataDefaults={dataDefaults}
              errors={errors}
              historyId={Number(positionId)}
              positionName={dataCurrent.name}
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
                    router.push("/shifts/positions");
                  }}
                  type="button"
                  variant="outlined"
                >
                  Cancel
                </Button>
                <Button
                  disabled={Object.keys(errors).length > 0 || isMutating}
                  startIcon={
                    isMutating ? <CircularProgress size="1rem" /> : <EditIcon />
                  }
                  type="submit"
                  variant="contained"
                >
                  Update shift position
                </Button>
              </CardActions>
            </Card>
          </form>
        </Box>
      </Container>
    </>
  );
};
