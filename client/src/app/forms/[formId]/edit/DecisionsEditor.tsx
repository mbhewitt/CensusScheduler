"use client";

import { Delete as DeleteIcon } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import type { IResRoleRowItem } from "@/components/types/roles";
import type { IDecisionOption, IFormDecision } from "@/lib/forms";

const newId = (p: string) => `${p}${Date.now().toString(36)}`;

// #845 / #846: what form editors decide per person on the answers page, e.g.
// Camp = Census Lab / Counter Culture / Not this year. Each choice can grant
// a role, have a capacity, and email the person when chosen.
export const DecisionsEditor = ({
  onChange,
  roles,
  value,
}: {
  onChange: (decisions: IFormDecision[]) => void;
  roles: IResRoleRowItem[];
  value: IFormDecision[];
}) => {
  const setD = (i: number, patch: Partial<IFormDecision>) =>
    onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const setO = (i: number, k: number, patch: Partial<IDecisionOption>) =>
    setD(i, {
      options: value[i].options.map((o, j) =>
        j === k ? { ...o, ...patch } : o
      ),
    });

  return (
    <>
      <Typography component="h2" sx={{ mb: 1 }} variant="h6">
        Decisions
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }} variant="body2">
        Made per person on the Answers page. Volunteers never see these here.
      </Typography>
      {value.map((d, i) => (
        <Card key={d.key} sx={{ mb: 2 }} variant="outlined">
          <CardContent>
            <Stack direction="row" gap={1} sx={{ mb: 2 }}>
              <TextField
                fullWidth
                label="Decision, e.g. Camp"
                onChange={(e) => setD(i, { label: e.target.value })}
                value={d.label}
              />
              <IconButton
                aria-label="Remove decision"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <DeleteIcon />
              </IconButton>
            </Stack>
            {d.options.map((o, k) => (
              <Stack
                alignItems="center"
                direction={{ xs: "column", sm: "row" }}
                gap={1}
                key={o.value}
                sx={{ mb: 1 }}
              >
                <TextField
                  label={`Choice ${k + 1}`}
                  onChange={(e) => setO(i, k, { label: e.target.value })}
                  size="small"
                  value={o.label}
                />
                <TextField
                  label="Gives role"
                  onChange={(e) =>
                    setO(i, k, { roleId: Number(e.target.value) || null })
                  }
                  select
                  size="small"
                  sx={{ minWidth: 180 }}
                  value={o.roleId ?? ""}
                >
                  <MenuItem value="">None</MenuItem>
                  {roles.map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.name}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Capacity"
                  onChange={(e) =>
                    setO(i, k, {
                      capacity:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  size="small"
                  sx={{ width: 110 }}
                  type="number"
                  value={o.capacity ?? ""}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(o.email)}
                      onChange={(e) => setO(i, k, { email: e.target.checked })}
                    />
                  }
                  label="Email them"
                />
                <IconButton
                  aria-label="Remove choice"
                  onClick={() =>
                    setD(i, { options: d.options.filter((_, j) => j !== k) })
                  }
                >
                  <DeleteIcon />
                </IconButton>
              </Stack>
            ))}
            <Button
              onClick={() =>
                setD(i, {
                  options: [...d.options, { label: "", value: newId("o") }],
                })
              }
              size="small"
            >
              Add a choice
            </Button>
          </CardContent>
        </Card>
      ))}
      <Button
        onClick={() =>
          onChange([...value, { key: newId("d"), label: "", options: [] }])
        }
        sx={{ mb: 3 }}
      >
        Add a decision
      </Button>
    </>
  );
};
