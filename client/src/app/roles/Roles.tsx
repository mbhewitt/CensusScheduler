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
  field?: "discord" | "display" | "positionSetup";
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
      positionSetup: true,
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
    // written out in full so tests/unit/apiParity sees each route is called
    const { url, what } = {
      discord: { url: `/api/roles/${id}/discord`, what: "Discord sync" },
      display: {
        url: `/api/roles/${id}/display`,
        what: "account page display",
      },
      positionSetup: {
        url: `/api/roles/${id}/position-setup`,
        what: "position setup",
      },
    }[field];
    try {
      const body: IReqRoleDisplayItem = {
        checked,
      };

      await fetcherTrigger(url, {
        arg: {
          body,
          draft: {
            before: { checked: !checked },
            label: `Role "${name}": ${what} ${checked ? "on" : "off"}`,
          },
          method: "PATCH",
        },
      });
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
      name: "Account page",
      options: {
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sort: false,
      },
    },
    {
      name: "Position setup",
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
  const dataTable = data.map((row) => {
    const { discord, display, id, name, positionSetup } = row;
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
        <Switch disabled checked={display} key={`${id}-role`} />,
        <Switch disabled checked={positionSetup} key={`${id}-position`} />,
        discordSwitch,
        <MoreMenu
          Icon={<MoreHorizIcon />}
          key={`${id}-menu`}
          MenuList={
            <MenuList>
              <Link href={`/roles/${id}/volunteers`}>
                <MenuItem>
                  <ListItemIcon>
                    <Groups3Icon />
                  </ListItemIcon>
                  <ListItemText>View volunteers</ListItemText>
                </MenuItem>
              </Link>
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
      <Switch
        checked={positionSetup}
        slotProps={{
          input: { "aria-label": `${name} position setup`, role: "switch" },
        }}
        onChange={(event) =>
          handleDisplayToggle({
            checked: event.target.checked,
            field: "positionSetup",
            id,
            name,
          })
        }
        key={`${id}-position`}
      />,
      discordSwitch,
      <MoreMenu
        Icon={<MoreHorizIcon />}
        key={`${id}-menu`}
        MenuList={
          <MenuList>
            <Link href={`/roles/${id}/volunteers`}>
              <MenuItem>
                <ListItemIcon>
                  <Groups3Icon />
                </ListItemIcon>
                <ListItemText>View volunteers</ListItemText>
              </MenuItem>
            </Link>
            <MenuItem
              onClick={() => {
                setDialogCurrent({
                  dialogItem: DialogList.Update,
                  role: row,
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
                  role: row,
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
      <Container component="main">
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
                    positionSetup: true,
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
