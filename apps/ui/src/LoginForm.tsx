import { Alert, Button, Stack, TextField } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { login } from "./api";
import { Frame } from "./Frame";

export function LoginForm() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const mutation = useMutation({
    mutationFn: () => login(username, password),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <Frame title="Welcome to Qamelot">
      <Stack component="form" spacing={2} onSubmit={submit}>
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          required
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {mutation.error ? <Alert severity="error">{mutation.error.message}</Alert> : null}
        <Button type="submit" variant="contained" disabled={mutation.isPending}>
          Sign in
        </Button>
      </Stack>
    </Frame>
  );
}
