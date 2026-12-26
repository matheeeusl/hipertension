interface Props {
  message: string;
}

export const ErrorAlert = ({ message }: Props) => (
  <div className="p-4 border border-destructive rounded-md">
    <p className="text-sm text-destructive">{message}</p>
  </div>
);
