import { useCallback, useContext, useState } from "react";
import { Dimensions, View } from "react-native";

import { NativeFlowContext, NativeGridController } from "@voloux/ui/core";

import type { ReactElement } from "react";
import type { LayoutChangeEvent } from "react-native";

import type { NativeGridProps } from "../types/native_grid_props.js";

/** A grid made of flex boxes. Its container keeps the padding, the background, and the size. */
export function NativeGrid(props: NativeGridProps): ReactElement {
  const { plan } = props;
  const flow = useContext(NativeFlowContext);
  const growth = props.fills ? { flexGrow: 1 } : undefined;
  const [gridWidth, setGridWidth] = useState(() => Dimensions.get("window").width);
  const handleLayout = useCallback((event: LayoutChangeEvent): void => {
    setGridWidth(event.nativeEvent.layout.width);
  }, []);

  const { before, items, after } = NativeGridController.collectItems(props.children);
  const columnCount = NativeGridController.countColumns(plan, gridWidth, items.length);
  const cells = NativeGridController.placeItems(items, columnCount);

  if (NativeGridController.isColumn(plan)) {
    return (
      <>
        {before}
        <View style={{ rowGap: plan.rowGap, ...growth }}>
          {cells.map((cell) => (
            <View
              key={cell.key}
              style={{
                alignItems: plan.justifyItems,
                justifyContent: plan.alignItems === "stretch" ? undefined : plan.alignItems,
                ...growth,
              }}
            >
              <NativeFlowContext value={NativeGridController.resolveCellFlow(plan, flow, cell)}>
                {cell.node}
              </NativeFlowContext>
            </View>
          ))}
        </View>
        {after}
      </>
    );
  }

  if (NativeGridController.hasSharedWidth(plan)) {
    // One wrapping row: items stay siblings when the number of columns changes, and keep their state.
    const halfGap = plan.columnGap / 2;
    return (
      <>
        {before}
        <View
          onLayout={plan.minColumnWidth !== undefined ? handleLayout : undefined}
          style={{
            alignContent: "stretch",
            alignItems: plan.alignItems,
            flexDirection: "row",
            flexWrap: "wrap",
            marginHorizontal: -halfGap,
            rowGap: plan.rowGap,
            ...growth,
          }}
        >
          {cells.map((cell) => (
            <View
              key={cell.key}
              style={{
                alignItems: plan.justifyItems,
                paddingHorizontal: halfGap,
                width: NativeGridController.resolvePercentWidth(
                  plan,
                  columnCount,
                  cell.column,
                  cell.span,
                ),
              }}
            >
              <NativeFlowContext value={NativeGridController.resolveCellFlow(plan, flow, cell)}>
                {cell.node}
              </NativeFlowContext>
            </View>
          ))}
        </View>
        {after}
      </>
    );
  }

  return (
    <>
      {before}
      <View style={{ rowGap: plan.rowGap, ...growth }}>
        {NativeGridController.groupRows(cells, columnCount).map((row) => (
          <View
            key={row.key}
            style={{
              alignItems: plan.alignItems,
              columnGap: plan.columnGap,
              flexDirection: "row",
              ...growth,
            }}
          >
            {row.cells.map((cell) => (
              <View
                key={cell.key}
                style={{
                  alignItems: plan.justifyItems,
                  ...NativeGridController.resolveFlexWidth(plan, cell.column, cell.span),
                }}
              >
                <NativeFlowContext value={NativeGridController.resolveCellFlow(plan, flow, cell)}>
                  {cell.node}
                </NativeFlowContext>
              </View>
            ))}
          </View>
        ))}
      </View>
      {after}
    </>
  );
}
