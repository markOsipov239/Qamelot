import { Autocomplete, TextField } from "@mui/material";
import { integrationCatalog, type IntegrationSystemDef } from "@qamelot/contracts";

import { filterIntegrationSystems, integrationSystemOptionLabel } from "./systemOptions";

export function SystemCombobox({
  inputValue,
  disabled,
  invalid,
  onInputValue,
}: {
  inputValue: string;
  disabled?: boolean;
  invalid: boolean;
  onInputValue: (value: string) => void;
}) {
  return (
    <Autocomplete
      freeSolo
      options={integrationCatalog}
      disabled={disabled}
      inputValue={inputValue}
      filterOptions={(_options, state) => filterIntegrationSystems(state.inputValue)}
      getOptionLabel={(option) =>
        typeof option === "string" ? option : integrationSystemOptionLabel(option)
      }
      isOptionEqualToValue={(option, value) =>
        typeof value !== "string" && option.id === value.id
      }
      onInputChange={(_event, next) => onInputValue(next)}
      renderInput={(params) => (
        <TextField
          {...params}
          label="System"
          error={invalid}
          helperText={invalid ? "Choose a system from the list" : undefined}
          autoComplete="off"
        />
      )}
      renderOption={(props, option: IntegrationSystemDef) => (
        <li {...props} key={option.id}>
          {integrationSystemOptionLabel(option)}
        </li>
      )}
    />
  );
}
