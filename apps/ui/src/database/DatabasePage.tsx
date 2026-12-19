import { Box, Stack, Tooltip, Typography } from "@mui/material";
import type { DatabaseQueryResult, DatabaseTable } from "@qamelot/contracts";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { fetchDatabase, fetchDatabaseTables, runDatabaseQuery } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import { DatabaseQuery } from "./DatabaseQuery";
import { DatabaseResults } from "./DatabaseResults";
import { DatabaseTables } from "./DatabaseTables";
import { databaseStatusLabel } from "./formatDatabaseCell";

export function DatabasePage() {
  const database = useQuery({ queryKey: ["database"], queryFn: fetchDatabase, retry: false });
  const connected = database.data?.connected === true;
  const tables = useQuery({
    queryKey: ["database", "tables"],
    queryFn: fetchDatabaseTables,
    enabled: connected,
    retry: false,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [sql, setSql] = useState("");
  const [result, setResult] = useState<DatabaseQueryResult | null>(null);
  const query = useMutation({
    mutationFn: runDatabaseQuery,
    onSuccess: (next) => {
      setResult(next);
    },
  });

  function openTable(table: DatabaseTable) {
    setSelected(table.name);
    setSql(table.previewSql);
    query.mutate(table.previewSql);
  }

  useEffect(() => {
    const first = tables.data?.[0];
    if (!first || selected) {
      return;
    }
    openTable(first);
  }, [tables.data, selected]);

  return (
    <Stack spacing={2} sx={{ minWidth: 0, maxWidth: "100%" }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Database
      </Typography>
      {database.error ? <DataError message={database.error.message} /> : null}
      {database.data ? (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
          <Tooltip title={databaseStatusLabel(database.data.connected)}>
            <Box
              aria-label={databaseStatusLabel(database.data.connected)}
              sx={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                flexShrink: 0,
                bgcolor: database.data.connected ? "success.main" : "error.main",
              }}
            />
          </Tooltip>
          <Typography sx={{ overflowWrap: "break-word" }}>URL: {database.data.url}</Typography>
        </Stack>
      ) : null}
      {tables.error ? <DataError message={tables.error.message} /> : null}
      {query.error ? <DataError message={query.error.message} /> : null}
      {connected ? (
        <Stack direction="row" spacing={2} alignItems="stretch" useFlexGap flexWrap="wrap" sx={{ minWidth: 0 }}>
          <DatabaseTables tables={tables.data ?? []} selected={selected} onSelect={openTable} />
          <Stack spacing={2} sx={{ flex: "1 1 280px", minWidth: 0, maxWidth: "100%" }}>
            <DatabaseQuery
              sql={sql}
              pending={query.isPending}
              onSqlChange={setSql}
              onRun={() => query.mutate(sql)}
            />
            <DatabaseResults result={result} />
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
