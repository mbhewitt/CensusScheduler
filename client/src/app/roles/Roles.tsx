"use client";

import {
  AddModerator as AddModeratorIcon,
  Edit as EditIcon,
  Groups3 as Groups3Icon,
  MoreHoriz as MoreHorizIcon,
  RemoveModerator as RemoveModeratorIcon,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Container,
  ListItemIcon,
  ListItemText,
  MenuItem,
  MenuList,
  Stack,
  Switch,
} from "@mui/material";
import Link from "next/link";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import { RolesDialogCreate } from "@/app/roles/RolesDialogCreate";
import { RolesDialogDelete } from "@/app/roles/RolesDialogDelete";
import { RolesDialogUpdate } from "@/app/roles/RolesDialogUpdate";
import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { MoreMenu } from "@/components/general/MoreMenu";
import { SnackbarText } from "@/components/general/SnackbarText";
import { Hero } from "@/components/layout/Hero";
import { DraftBanner } from "@/components/drafts/DraftBanner";
import type {
  IReqRoleDisplayItem,
  IResRoleRowItem,
} from "@/components/types/roles";
import { PROTECTED_ROLE_IDS } from "@/constants";
import { DRAFT_SAVED, fetcherGet, fetcherTrigger } from "@/utils/fetcher";
import {
  setCellHeaderPropsCenter,
  setCellPropsCenter,
} from "@/utils/setCellPropsCenter";

enum DialogList {
  Create,
  Delete,
  Update,
}
interface IRoleDisplay {
  checked: boolean;
  field?: "discord" | "display";
  id: number;
  name: string;
}

export const Roles = () => {
  // state
  // ------------------------------------------------------------
  const [dialogCurrent, setDialogCurrent] = useState({
    dialogItem: 0,
    role: {
      discord: false,
      display: true,
      id: 0,
      name: "",
    },
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResRoleRowItem[];
    error: Error | undefined;
  } = useSWR("/api/roles", fetcherGet);
  const { mutate } = useSWRConfig();

  // other hooks
  // ------------------------------------------------------------
  const { enqueueSnackbar } = useSnackbar();

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  const handleDisplayToggle = async ({
    checked,
    field = "display",
    id,
    name,
  }: IRoleDisplay) => {
    const what = field === "discord" ? "Discord sync" : "display";
    try {
      const body: IReqRoleDisplayItem = {
        checked,
      };

      await fetcherTrigger(
        field === "discord"
          ? `/api/roles/${id}/discord`
          : `/api/roles/${id}/display`,
        {
          arg: {
            body,
            draft: {
              before: { checked: !checked },
              label: `Role "${name}": ${what} ${checked ? "on" : "off"}`,
            },
            method: "PATCH",
          },
        }
      );
      mutate("/api/roles");

      enqueueSnackbar(
        <SnackbarText>
          <strong>{name}</strong> role {what} {checked ? "on" : "off"}{" "}
          {DRAFT_SAVED}
        </SnackbarText>,
        {
          variant: "success",
        }
      );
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
  // prepare datatable
  const columnList = [
    {
      name: "Name",
      options: {
        sortThirdClickReset: true,
      },
    },
    {
      name: "Display",
      options: {
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
    {
      name: "Discord",
      options: {
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
    {
      name: "Actions",
      options: {
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
  ];
  const dataTable = data.map(({ discord, display, id, name }) => {
    // #414: any role, built-in or not, can be mirrored to Discord
    const discordSwitch = (
      <Switch
        checked={discord}
        slotProps={{
          input: { "aria-label": `${name} Discord sync`, role: "switch" },
        }}
        key={`${id}-discord`}
        onChange={(event) =>
          handleDisplayToggle({
            checked: event.target.checked,
            field: "discord",
            id,
            name,
          })
        }
      />
    );
    // if role ID is super admin, admin, or behavioral standards
    // then disable actions
    if (PROTECTED_ROLE_IDS.includes(id)) {
      return [
        name,
        <Switch
          disabled
          checked={display}
          key={`${id}-role`}
          slotProps={{
            input: { "aria-label": `${name} display`, role: "switch" },
          }}
        />,
        discordSwitch,
        <MoreMenu
          label={`More actions for ${name}`}
          Icon={<MoreHorizIcon />}
          key={`${id}-menu`}
          MenuList={
            <MenuList>
              <MenuItem component={Link} href={`/roles/${id}/volunteers`}>
                <ListItemIcon>
                  <Groups3Icon />
                </ListItemIcon>
                <ListItemText>View volunteers</ListItemText>
              </MenuItem>
            </MenuList>
          }
        />,
      ];
    }

    // else display normal row
    return [
      name,
      <Switch
        checked={display}
        slotProps={{
          input: { "aria-label": `${name} display`, role: "switch" },
        }}
        onChange={(event) =>
          handleDisplayToggle({
            checked: event.target.checked,
            id,
            name,
          })
        }
        key={`${id}-role`}
      />,
      discordSwitch,
      <MoreMenu
        label={`More actions for ${name}`}
        Icon={<MoreHorizIcon />}
        key={`${id}-menu`}
        MenuList={
          <MenuList>
            <MenuItem component={Link} href={`/roles/${id}/volunteers`}>
              <ListItemIcon>
                <Groups3Icon />
              </ListItemIcon>
              <ListItemText>View volunteers</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setDialogCurrent({
                  dialogItem: DialogList.Update,
                  role: { discord, display, id, name },
                });
                setIsDialogOpen(true);
              }}
            >
              <ListItemIcon>
                <EditIcon />
              </ListItemIcon>
              <ListItemText>Update role</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setDialogCurrent({
                  dialogItem: DialogList.Delete,
                  role: { discord, display, id, name },
                });
                setIsDialogOpen(true);
              }}
            >
              <ListItemIcon>
                <RemoveModeratorIcon />
              </ListItemIcon>
              <ListItemText>Delete role</ListItemText>
            </MenuItem>
          </MenuList>
        }
      />,
    ];
  });
  const optionListCustom = {
    filter: false,
    sortOrder: {
      direction: "asc" as const,
      name: "Name",
    },
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/storage.jpg)",
          backgroundSize: "cover",
        }}
        text="Roles"
      />
      <Container>
        <DraftBanner prefix={"/api/roles"} />
        <Box component="section">
          <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
            <Button
              onClick={() => {
                setDialogCurrent({
                  dialogItem: DialogList.Create,
                  role: {
                    discord: false,
                    display: true,
                    id: 0,
                    name: "",
                  },
                });
                setIsDialogOpen(true);
              }}
              startIcon={<AddModeratorIcon />}
              type="button"
              variant="contained"
            >
              Create role
            </Button>
          </Stack>
          <DataTable
            columnList={columnList}
            dataTable={dataTable}
            optionListCustom={optionListCustom}
          />
        </Box>
      </Container>

      {/* create dialog */}
      <RolesDialogCreate
        handleDialogClose={() => setIsDialogOpen(false)}
        isDialogOpen={
          dialogCurrent.dialogItem === DialogList.Create && isDialogOpen
        }
        roleList={data}
      />

      {/* delete dialog */}
      <RolesDialogDelete
        handleDialogClose={() => setIsDialogOpen(false)}
        isDialogOpen={
          dialogCurrent.dialogItem === DialogList.Delete && isDialogOpen
        }
        roleItem={dialogCurrent.role}
      />

      {/* update dialog */}
      <RolesDialogUpdate
        handleDialogClose={() => setIsDialogOpen(false)}
        isDialogOpen={
          dialogCurrent.dialogItem === DialogList.Update && isDialogOpen
        }
        roleItem={dialogCurrent.role}
        roleList={data}
      />
    </>
  );
};
