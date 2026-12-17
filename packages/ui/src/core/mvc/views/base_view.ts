export abstract class BaseView<TInput, TOutput> {
  abstract render(input: TInput): TOutput;

  renderMany(inputs: readonly TInput[]): readonly TOutput[] {
    return inputs.map((item) => this.render(item));
  }
}
