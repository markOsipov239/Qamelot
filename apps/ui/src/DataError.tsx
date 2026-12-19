import { Alert } from "@mui/material";

export function DataError({ message }: { message: string }) {
  return <Alert severity="error">{message}</Alert>;
}
