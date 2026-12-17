export abstract class Entity<TId extends string, TProps extends Readonly<Record<string, unknown>>> {
  readonly id: TId;
  protected readonly props: Readonly<TProps>;

  protected constructor(id: TId, props: TProps) {
    if (id.trim().length === 0) {
      throw new RangeError("Entity identifier must be a non-empty, non-whitespace string.");
    }
    this.id = id;
    this.props = Object.freeze({ ...props });
  }

  equals(other: Entity<TId, TProps> | null | undefined): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    if (Object.getPrototypeOf(this) !== Object.getPrototypeOf(other)) {
      return false;
    }
    return this.id === other.id;
  }
}
