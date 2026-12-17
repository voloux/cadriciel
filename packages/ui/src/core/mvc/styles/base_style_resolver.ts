export abstract class BaseStyleResolver<TInput, TOutput> {
  abstract resolve(input: TInput): TOutput;

  resolveMany(inputs: readonly TInput[]): readonly TOutput[] {
    return inputs.map((item) => this.resolve(item));
  }
}
