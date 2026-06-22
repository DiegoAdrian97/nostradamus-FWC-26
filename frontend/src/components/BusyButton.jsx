import { Button, CircularProgress } from "@mui/material";

export default function BusyButton({
  children,
  busyText = "Trabajando…",
  isBusy = false,
  disabled = false,
  startIcon,
  variant = "contained",
  color = "primary",
  onClick,
  ...rest
}) {
  return (
    <Button
      variant={variant}
      color={color}
      disabled={disabled || isBusy}
      onClick={onClick}
      startIcon={isBusy ? <CircularProgress size={16} color="inherit" /> : startIcon}
      {...rest}
    >
      {isBusy ? busyText : children}
    </Button>
  );
}
