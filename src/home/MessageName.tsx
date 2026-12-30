// Only the database decides who earns a badge. Names are free text.
type Props = { message: { name: string; is_owner?: boolean } }

export default function MessageName({ message }: Props) {
  return (
    <span className="font-medium">
      <span aria-hidden="true" className="text-dim">&gt; </span>
      <bdi>{message.name}</bdi>
      {message.is_owner === true && (
        <span
          role="img"
          aria-label="Site owner"
          className="ml-2 inline-block border border-ink bg-ink px-1 text-[11px] font-bold text-paper"
        >
          author
        </span>
      )}
    </span>
  )
}
