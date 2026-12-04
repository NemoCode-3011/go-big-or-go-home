type FormErrorProps = { message: string };

export default function FormError({ message }: FormErrorProps) {
  return (
    <p role="alert" className="rounded-xl border border-error/30 bg-error/5 p-3 text-sm text-error">
      {message}
    </p>
  );
}