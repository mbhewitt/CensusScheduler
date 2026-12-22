"use client";

import { GridView as GridViewIcon } from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  Container,
  lighten,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import dayjs from "dayjs";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import { MUIDataTableColumn } from "mui-datatables";
import { useRouter } from "next/navigation";
import { useContext, useEffect } from "react";
import useSWR from "swr";
import { useImmer } from "use-immer";

import { DataTable } from "@/components/general/DataTable";
import { ErrorPage } from "@/components/general/ErrorPage";
import { Loading } from "@/components/general/Loading";
import { Hero } from "@/components/layout/Hero";
import type { IResShiftRowItem } from "@/components/types/shifts";
import { DeveloperModeContext } from "@/state/developer-mode/context";
import { fetcherGet } from "@/utils/fetcher";
import { cellText } from "@/utils/cellText";
import { formatDateName, formatTime } from "@/utils/formatDateTime";
import { getColorMap } from "@/utils/getColorMap";

// The table view of the shift list (#481): ShiftsAgenda shows it to super admins
// off playa only.
export const Shifts = ({ onCardView }: { onCardView: () => void }) => {
  // context
  // ------------------------------------------------------------
  const {
    developerModeState: {
      dateTime: { value: dateTimeValue },
    },
  } = useContext(DeveloperModeContext);

  // state
  // ------------------------------------------------------------
  const columnNameDateHidden = "Date - hidden";
  const columnNameDate = "Date";
  const columnNameTypeHidden = "Type - hidden";
  const [columnList, setColumnList] = useImmer<MUIDataTableColumn[]>([
    {
      name: "Shift times ID - hidden", // hide for row click
      options: {
        display: false,
        filter: false,
      },
    },
    {
      name: columnNameDateHidden, // hide for filter dialog
      label: "Timeline",
      options: {
        display: false,
        filterList: ["Present / Future"],
        filterOptions: {
          names: ["Present / Future", "Past"],
        },
      },
    },
    {
      name: columnNameDate,
      options: {
        sortThirdClickReset: true,
        sortCompare: (order: string) => {
          return (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            shift1: { [key: string]: any },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            shift2: { [key: string]: any }
          ) => {
            const dateTime1 = shift1.rowData[1];
            const dateTime2 = shift2.rowData[1];

            return dayjs(dateTime1).isAfter(dayjs(dateTime2)) && order === "asc"
              ? 1
              : -1;
          };
        },
      },
    },
    {
      name: "Time",
      options: { filter: false, sortThirdClickReset: true },
    },
    {
      name: "CSP",
      options: {
        filter: false,
        sort: false,
      },
    },
    {
      name: columnNameTypeHidden, // hide for filter dialog
      label: "Type",
      options: {
        display: false,
      },
    },
    {
      name: "Type",
      options: {
        filter: false,
        sortThirdClickReset: true,
        sortCompare: (order: string) => {
          return (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            shift1: { [key: string]: any },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            shift2: { [key: string]: any }
          ) => {
            const type1 = shift1.data.props.label;
            const type2 = shift2.data.props.label;

            return type1 > type2 && order === "asc" ? 1 : -1;
          };
        },
      },
    },
    {
      name: "Filled / Total",
      options: {
        // Underlying value stays "<filled> / <total>" so the filter logic
        // below and the existing Date-row alternation (which sorts by
        // string) keep working. customBodyRender just transforms the cell
        // *display*: highlight the filled count in pink + bold when the
        // shift still has open slots (Mew, 2026-05-25).
        customBodyRender: (value: string) => {
          const [filledStr, totalStr] = value.split(" / ");
          const filled = Number(filledStr);
          const total = Number(totalStr);
          const isOpen = filled < total;
          if (!isOpen) return value;
          return (
            <span>
              <span
                style={{
                  color: theme.palette.secondary.main,
                  fontWeight: 700,
                }}
              >
                {filledStr}
              </span>
              {` / ${totalStr}`}
            </span>
          );
        },
        filterOptions: {
          logic: (value: string, filterValue: string[]) => {
            const [filled, total] = value
              .split(" / ")
              .map((string) => Number(string));
            const show =
              (filterValue.indexOf("Full") >= 0 && filled >= total) ||
              (filterValue.indexOf("Open") >= 0 && filled < total);

            // returning false means that the value will display
            return !show;
          },
          names: ["Full", "Open"],
        },
        sort: false,
      },
    },
  ]);

  // fetching, mutation, and revalidation
  // ------------------------------------------------------------
  const {
    data,
    error,
  }: {
    data: IResShiftRowItem[];
    error: Error | undefined;
  } = useSWR("/api/shifts", fetcherGet);

  // other hooks
  // ------------------------------------------------------------
  const router = useRouter();
  const theme = useTheme();

  // side effects
  // ------------------------------------------------------------
  useEffect(() => {
    // if filter list state is stored in session storage
    // then update column list state with filter list state
    const filterListStateStorage = JSON.parse(
      sessionStorage.getItem("filterListState") ?? "[]"
    );

    if (filterListStateStorage.length > 0) {
      setColumnList((prevColumnList) =>
        prevColumnList.forEach((prevColumnItem, index) => {
          if (prevColumnItem.options) {
            prevColumnItem.options.filterList = filterListStateStorage[index];
          }
        })
      );
    }
  }, [setColumnList]);
  useEffect(() => {
    const dateTimeActive = dateTimeValue ?? dayjs();

    // if dateTimeValue updates
    // then update filter logic for "Date - hidden" column
    setColumnList((prevColumnList) => {
      prevColumnList.forEach((prevColumnItem) => {
        if (
          prevColumnItem.name === columnNameDateHidden &&
          prevColumnItem.options &&
          prevColumnItem.options.filterOptions
        ) {
          prevColumnItem.options.filterOptions.logic = (
            dateHiddenValue: string,
            filterValue: string[]
          ) => {
            const show =
              (filterValue.indexOf("Present / Future") >= 0 &&
                dayjs(dateHiddenValue).isSameOrAfter(dateTimeActive, "date")) ||
              (filterValue.indexOf("Past") >= 0 &&
                dayjs(dateHiddenValue).isBefore(dateTimeActive, "date"));

            // returning false means that the value will display
            return !show;
          };
        }
      });
    });
  }, [dateTimeValue, setColumnList]);
  useEffect(() => {
    // if data exists
    // then customize the filter options display for date and type columns
    if (data) {
      const dateFilterList: string[] = [];
      const typeFilterList: string[] = [];

      data.forEach(({ date, dateName, type }) => {
        dateFilterList.push(
          dateName ? formatDateName(date, dateName) : formatDateName(date)
        );
        typeFilterList.push(type);
      });

      const dateFilterListDisplay = [...new Set(dateFilterList)];
      const typeFilterListDisplay = [...new Set(typeFilterList)].sort();

      setColumnList((prevColumnList) =>
        prevColumnList.forEach((prevColumnItem) => {
          if (prevColumnItem.options) {
            switch (prevColumnItem.name) {
              case columnNameDate:
                prevColumnItem.options.filterOptions = {
                  ...prevColumnItem.options.filterOptions,
                  names: dateFilterListDisplay,
                };
                break;
              case columnNameTypeHidden:
                prevColumnItem.options.filterOptions = {
                  ...prevColumnItem.options.filterOptions,
                  names: typeFilterListDisplay,
                };
                break;
              default:
            }
          }
        })
      );
    }
  }, [data, setColumnList]);

  // logic
  // ------------------------------------------------------------
  if (error) return <ErrorPage />;
  if (!data) return <Loading />;

  dayjs.extend(isSameOrAfter);

  // prepare datatable
  const colorMapDisplay = getColorMap(data);
  const dataTable = data.map(
    ({
      canceled,
      cspMax,
      cspMin,
      date,
      dateName,
      department: { name: departmentName },
      embargoedUntil,
      endTime,
      id,
      slotsFilled,
      slotsTotal,
      startTime,
      type,
    }) => {
      const cspDisplay =
        cspMin === cspMax ? `${cspMin}` : `${cspMin}-${cspMax}`;
      const typeCell = canceled ? (
        <Box
          key={`${id}-type`}
          sx={{ alignItems: "center", display: "flex", gap: 1 }}
        >
          <Chip
            label={type}
            sx={{
              backgroundColor: colorMapDisplay[departmentName],
              textDecoration: "line-through",
            }}
          />
          <Typography
            component="span"
            sx={{ color: "error.main", fontWeight: 700 }}
          >
            CANCELED
          </Typography>
        </Box>
      ) : embargoedUntil ? (
        // #869: only admins get embargoed rows
        <Box
          key={`${id}-type`}
          sx={{ alignItems: "center", display: "flex", gap: 1 }}
        >
          <Chip
            label={type}
            sx={{ backgroundColor: colorMapDisplay[departmentName] }}
          />
          <Typography component="span" sx={{ fontStyle: "italic" }}>
            Opens {embargoedUntil.slice(0, 16)}
          </Typography>
        </Box>
      ) : (
        <Chip
          key={`${id}-chip`}
          label={type}
          sx={{ backgroundColor: colorMapDisplay[departmentName] }}
        />
      );
      return [
        id, // hide for row click
        date, // hide for filter dialog (Present/Future vs Past)
        formatDateName(date, dateName),
        formatTime(startTime, endTime),
        cspDisplay,
        type, // hide for filter dialog
        typeCell,
        `${slotsFilled} / ${slotsTotal}`,
      ];
    }
  );

  let shiftDateCurrent = "";
  let shiftDateToggle = false;
  const optionListCustom = {
    download: true,
    downloadOptions: {
      filename: `census-shifts-${dayjs().format("YYYY-MM-DD")}.csv`,
      // what the table shows: the filtered rows and the visible columns
      filterOptions: {
        useDisplayedColumnsOnly: true,
        useDisplayedRowsOnly: true,
      },
    },
    // the Type cell is a chip; export its text. The BOM keeps Excel in UTF-8.
    onDownload: (
      buildHead: (columns: unknown) => string,
      buildBody: (rows: unknown) => string,
      columns: unknown,
      rows: { data: unknown[] }[]
    ) =>
      "\uFEFF" +
      buildHead(columns) +
      buildBody(rows.map((row) => ({ ...row, data: row.data.map(cellText) }))),
    onFilterChange: (
      _: MUIDataTableColumn | null | string,
      filterList: string[][]
    ) => {
      sessionStorage.setItem("filterListState", JSON.stringify(filterList));
    },
    onRowClick: (row: string[]) => {
      router.push(`/shifts/${row[0]}/volunteers`);
    },
    rowHover: true,
    search: false,
    setRowProps: (row: string[]) => {
      if (row[2] !== shiftDateCurrent) {
        [, , shiftDateCurrent] = row;
        shiftDateToggle = !shiftDateToggle;
      }

      return {
        sx: {
          backgroundColor: shiftDateToggle
            ? lighten(theme.palette.secondary.main, 0.9)
            : theme.palette.common.white,
          cursor: "pointer",
        },
      };
    },
    sortFilterList: false,
    sortOrder: {
      direction: "asc" as const,
      name: "Date",
    },
  };

  // render
  // ------------------------------------------------------------
  return (
    <>
      <Hero
        imageStyles={{
          backgroundImage: "url(/banners/databeast-volunteers-exiting.jpg)",
          backgroundSize: "cover",
        }}
        text="Shifts"
      />
      <Container component="main">
        <Box component="section">
          <Stack direction="row" justifyContent="flex-end" sx={{ my: 1 }}>
            <Button onClick={onCardView} startIcon={<GridViewIcon />}>
              Card view
            </Button>
          </Stack>
          <DataTable
            columnList={columnList}
            dataTable={dataTable}
            optionListCustom={optionListCustom}
          />
        </Box>
      </Container>
    </>
  );
};
