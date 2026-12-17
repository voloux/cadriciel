export interface QueryRangeOperator<TValue> {
  readonly eq?: TValue;
  readonly neq?: TValue;
  readonly gt?: TValue;
  readonly gte?: TValue;
  readonly lt?: TValue;
  readonly lte?: TValue;
  readonly in?: readonly TValue[];
  readonly contains?: string;
}
