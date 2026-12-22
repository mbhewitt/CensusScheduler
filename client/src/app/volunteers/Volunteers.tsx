"use client";

import { Chat as ChatIcon } from "@mui/icons-material";
import {
  Box,
  Chip,
  Container,
  TableCell,
  TableRow,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { green, grey, red } from "@mui/material/colors";
import {
  debounceSearchRender,
  FilterType,
  MUIDataTableOptions,
} from "mui-datatables";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";

import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResVolunteerShiftCountItem } from "@/components/types/volunteers";
import { fetcherGet } from "@/utils/fetcher";
import {
  setCellHeaderPropsCenter,
  setCellPropsCenter,
} from "@/utils/setCellPropsCenter";
import { VOLUNTEERS_LIST_STATE_KEY } from "@/utils/resetFilterList";

const sortCompareShiftCount = (order: string) => {
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    volunteer1: { [key: string]: any },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    volunteer2: { [key: string]: any }
  ) => {
    const value1 =
      volunteer1.data.props.label || Number(volunteer1.data.props.children);
    const value2 =
      volunteer2.data.props.label || Number(volunteer2.data.props.children);

    return (value1 - value2) * (order === "asc" ? 1 : -1);
  };
};

export const Volunteers = () => {
  // other hooks
  // ------------------------------------------------------------
  const router = useRouter();
  // the same breakpoint the shared DataTable stacks rows at
  const isMobile = useMediaQuery("(max-width:600px)");

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResVolunteerShiftCountItem[];
    error: Error | undefined;
  } = useSWR("/api/volunteers", fetcherGet);

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  // prepare datatable
  const columnList = [
    {
      name: "Shiftboard ID - hidden",
      options: { display: false, filter: false }, // hide for row click
    },
    {
      name: "Playa name",
      options: {
        filter: false,
        sortThirdClickReset: true,
      },
    },
    {
      name: "Default world name",
      options: {
        filter: false,
        sortThirdClickReset: true,
      },
    },
    {
      name: "Attended",
      options: {
        filter: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sortCompare: sortCompareShiftCount,
        sortThirdClickReset: true,
      },
    },
    {
      name: "CSP",
      options: {
        filter: false,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sortCompare: sortCompareShiftCount,
        sortThirdClickReset: true,
      },
    },
    {
      name: "Absent",
      options: {
        customFilterListOptions: {
          render: (value: string) => `Absent: ${value}`,
        },
        filterOptions: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          logic: (value: any, filterValue: string[]) => {
            const count = value.props.label || Number(value.props.children);
            const show = filterValue.indexOf("One or more") >= 0 && count > 0;

            // returning false means that the value will display
            return !show;
          },
          names: ["One or more"],
        },
        filterType: "checkbox" as FilterType,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sortCompare: sortCompareShiftCount,
        sortThirdClickReset: true,
      },
    },
    {
      name: "Remaining",
      options: {
        customFilterListOptions: {
          render: (value: string) => `Remaining: ${value}`,
        },
        filterOptions: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          logic: (value: any, filterValue: string[]) => {
            const count = value.props.label || Number(value.props.children);
            const show = filterValue.indexOf("One or more") >= 0 && count > 0;

            // returning false means that the value will display
            return !show;
          },
          names: ["One or more"],
        },
        filterType: "checkbox" as FilterType,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sortCompare: sortCompareShiftCount,
        sortThirdClickReset: true,
      },
    },
    {
      name: "Notes",
      options: {
        customFilterListOptions: {
          render: (value: string) => `Notes: ${value}`,
        },
        filterOptions: {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          logic: (value: any, filterValue: string[]) => {
            const { color } = value.props;
            const show =
              filterValue.indexOf("Recorded") >= 0 && color === "primary";

            // returning false means that the value will display
            return !show;
          },
          names: ["Recorded"],
        },
        filterType: "checkbox" as FilterType,
        setCellHeaderProps: setCellHeaderPropsCenter,
        setCellProps: setCellPropsCenter,
        sortCompare: (order: string) => {
          return (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            volunteer1: { [key: string]: any },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            volunteer2: { [key: string]: any }
          ) => {
            const value1 = volunteer1.data.props.color;
            const value2 = volunteer2.data.props.color;

            return value1 > value2 && order === "asc" ? 1 : -1;
          };
        },
        sortThirdClickReset: true,
      },
    },
  ];
  const dataTable = data.map(
    ({
      absentCount,
      attendedCount,
      csp,
      isNotes,
      playaName,
      remainingCount,
      shiftboardId,
      worldName,
    }) => {
      return [
        shiftboardId,
        playaName,
        worldName,
        attendedCount > 0 ? (
          <Typography sx={{ fontSize: "14px" }}>{attendedCount}</Typography>
        ) : (
          <Typography sx={{ color: grey[500], fontSize: "14px" }}>0</Typography>
        ),
        csp > 0 ? (
          <Typography sx={{ fontSize: "14px", fontWeight: 600 }}>
            {csp}
          </Typography>
        ) : (
          <Typography sx={{ color: grey[500], fontSize: "14px" }}>0</Typography>
        ),
        absentCount > 0 ? (
          <Chip label={absentCount} sx={{ background: red[100] }} />
        ) : (
          <Typography sx={{ color: grey[500], fontSize: "14px" }}>0</Typography>
        ),
        remainingCount > 0 ? (
          <Chip label={remainingCount} sx={{ background: green[100] }} />
        ) : (
          <Typography sx={{ color: grey[500], fontSize: "14px" }}>0</Typography>
        ),
        isNotes ? <ChatIcon color="primary" /> : <ChatIcon color="disabled" />,
      ];
    }
  );
  // #636: the search and filters survive opening a volunteer and coming back.
  // Read after the data check above, so this only runs in the browser.
  const saved: { filterList?: string[][]; searchText?: string | null } =
    JSON.parse(sessionStorage.getItem(VOLUNTEERS_LIST_STATE_KEY) ?? "{}");
  const columnListSaved = columnList.map((column, index) => ({
    ...column,
    options: { ...column.options, filterList: saved.filterList?.[index] },
  }));

  const optionListCustom: MUIDataTableOptions = {
    onTableChange: (_, { filterList, searchText }) => {
      sessionStorage.setItem(
        VOLUNTEERS_LIST_STATE_KEY,
        JSON.stringify({ filterList, searchText })
      );
    },
    // #636: everyone on one page; search is the way to find a person
    pagination: false,
    // re-drawing everyone on each key stalls typing, so wait for a pause
    customSearchRender: debounceSearchRender(300),
    searchAlwaysOpen: true,
    searchPlaceholder: "Search by name",
    // no autofocus (it would raise the keyboard on tablets and phones);
    // type=search gives the browser's own clear button
    searchProps: {
      autoFocus: false,
      inputProps: { "aria-label": "Search by name" },
      type: "search",
    } as MUIDataTableOptions["searchProps"],
    searchText: saved.searchText ?? "",
    // with everyone on one page, a phone gets two lines per person instead of
    // a seven-line card
    ...(isMobile && {
      customRowRender: (_: unknown, dataIndex: number) => {
        const v = data[dataIndex];
        return (
          <TableRow hover key={v.shiftboardId}>
            <TableCell sx={{ p: 0 }}>
              <Link href={`/volunteers/${v.shiftboardId}/info`}>
                <Box sx={{ px: 2, py: 1.5 }}>
                  <Typography component="div" sx={{ fontWeight: 600 }}>
                    {v.playaName} &quot;{v.worldName}&quot;
                  </Typography>
                  <Typography component="div" variant="body2">
                    Attended {v.attendedCount} · CSP {v.csp} · Absent{" "}
                    {v.absentCount} · Remaining {v.remainingCount}
                    {v.isNotes && " · Has notes"}
                  </Typography>
                </Box>
              </Link>
            </TableCell>
          </TableRow>
        );
      },
    }),
    onRowClick: (row: string[]) => {
      router.push(`/volunteers/${row[0]}/info`);
    },
    rowHover: true,
    setRowProps: () => {
      return {
        sx: {
          cursor: "pointer",
        },
      };
    },
    sortOrder: {
      direction: "asc" as const,
      name: "Playa name",
    },
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/volunteers-greeting.jpg)",
          backgroundSize: "cover",
        }}
        text="Volunteers"
      />
      <Container component="main">
        <Box component="section">
          <DataTable
            columnList={columnListSaved}
            dataTable={dataTable}
            optionListCustom={optionListCustom}
          />
        </Box>
      </Container>
    </>
  );
};
