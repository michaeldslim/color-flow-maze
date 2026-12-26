import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, PanResponder, Text, View } from 'react-native';
import type { TGridPos, TPathLinkLevel } from '../../pathLinkLogic';
import {
  cellFromPoint,
  getCheckpointOrder,
  maxCheckpointOrder,
  pathKeys,
  pathLinkGridMetrics,
} from '../../pathLinkLogic';
import { gameStyles } from '../theme';

const BOARD_PADDING = 10;
const CELL_INSET = 2;

type TPathSegment = {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

function pathConnectorSegments(path: TGridPos[], cellW: number, cellH: number): TPathSegment[] {
  if (path.length < 2) return [];
  const stroke = Math.max(5, Math.min(cellW, cellH) * 0.32);
  const segments: TPathSegment[] = [];
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    if (a.row === b.row) {
      const colMin = Math.min(a.col, b.col);
      segments.push({
        key: `h-${i}-${a.row}-${colMin}`,
        left: colMin * cellW + cellW / 2,
        top: a.row * cellH + cellH / 2 - stroke / 2,
        width: cellW,
        height: stroke,
      });
    } else {
      const rowMin = Math.min(a.row, b.row);
      segments.push({
        key: `v-${i}-${rowMin}-${a.col}`,
        left: a.col * cellW + cellW / 2 - stroke / 2,
        top: rowMin * cellH + cellH / 2,
        width: stroke,
        height: cellH,
      });
    }
  }
  return segments;
}

function pathStepIndex(path: TGridPos[]): Map<string, number> {
  const map = new Map<string, number>();
  path.forEach((p, i) => map.set(`${p.row},${p.col}`, i + 1));
  return map;
}

function PathLinkFinalCheckpoint({ order }: { order: number }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 580,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.65] });

  return (
    <Animated.View
      style={[
        gameStyles.pathLinkCheckpoint,
        gameStyles.pathLinkCheckpointFinal,
        { transform: [{ scale }] },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          gameStyles.pathLinkCheckpointFinalRing,
          { opacity: ringOpacity, transform: [{ scale: ringScale }] },
        ]}
      />
      <Text style={[gameStyles.pathLinkCheckpointText, gameStyles.pathLinkCheckpointFinalText]}>{order}</Text>
    </Animated.View>
  );
}

type Props = {
  level: TPathLinkLevel;
  path: TGridPos[];
  boardSize: number;
  onExtend: (pos: TGridPos) => void;
  enabled: boolean;
  upcomingCell?: TGridPos | null;
  /** Level 3+: highlight playable cells not yet on the path */
  showUnvisitedHints?: boolean;
};

const PathLinkBoard: React.FC<Props> = ({
  level,
  path,
  boardSize,
  onExtend,
  enabled,
  upcomingCell,
  showUnvisitedHints = false,
}) => {
  const pathSet = useMemo(() => pathKeys(path), [path]);
  const stepByCell = useMemo(() => pathStepIndex(path), [path]);
  const onExtendRef = useRef(onExtend);
  onExtendRef.current = onExtend;

  const { inner, cellW, cellH } = useMemo(
    () => pathLinkGridMetrics(boardSize, level.rows, level.cols, BOARD_PADDING),
    [boardSize, level.rows, level.cols],
  );

  const connectors = useMemo(() => pathConnectorSegments(path, cellW, cellH), [path, cellW, cellH]);
  const finalCheckpointOrder = useMemo(() => maxCheckpointOrder(level), [level]);

  const applyTouch = (localX: number, localY: number) => {
    const cell = cellFromPoint(localX, localY, boardSize, level.rows, level.cols, BOARD_PADDING);
    if (cell) onExtendRef.current(cell);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => enabled,
        onStartShouldSetPanResponderCapture: () => enabled,
        onMoveShouldSetPanResponder: () => enabled,
        onMoveShouldSetPanResponderCapture: () => enabled,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          applyTouch(locationX, locationY);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          applyTouch(locationX, locationY);
        },
      }),
    [enabled, boardSize, level.rows, level.cols],
  );

  return (
    <View
      style={[gameStyles.board, gameStyles.pathLinkBoard, { width: boardSize, height: boardSize }]}
      collapsable={false}
      {...(enabled ? panResponder.panHandlers : undefined)}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: BOARD_PADDING,
          top: BOARD_PADDING,
          width: inner,
          height: inner,
        }}
      >
        {connectors.map((seg) => (
          <View
            key={seg.key}
            style={[
              gameStyles.pathLinkPathConnector,
              { left: seg.left, top: seg.top, width: seg.width, height: seg.height },
            ]}
          />
        ))}
        {level.playable.map((row, r) => (
          <View
            key={`r-${r}`}
            style={{
              flexDirection: 'row',
              width: inner,
              height: cellH,
            }}
          >
            {row.map((playable, c) => {
              const onPath = pathSet.has(`${r},${c}`);
              const order = playable ? getCheckpointOrder(level, { row: r, col: c }) : null;
              const isEnd =
                path.length > 0 && path[path.length - 1].row === r && path[path.length - 1].col === c;
              const step = onPath ? stepByCell.get(`${r},${c}`) : undefined;
              const isUpcoming =
                upcomingCell !== null &&
                upcomingCell !== undefined &&
                upcomingCell.row === r &&
                upcomingCell.col === c;
              const isWalkableTodo =
                playable && showUnvisitedHints && !onPath && order === null;

              return (
                <View
                  key={`c-${r}-${c}`}
                  style={[
                    gameStyles.pathLinkCell,
                    {
                      width: cellW,
                      height: cellH,
                      padding: CELL_INSET,
                    },
                  ]}
                >
                  <View
                    style={[
                      gameStyles.pathLinkCellInner,
                      !playable && gameStyles.pathLinkCellInnerBlocked,
                      playable && !onPath && !isWalkableTodo && gameStyles.pathLinkCellInnerWalkable,
                      isWalkableTodo && gameStyles.pathLinkCellInnerWalkableTodo,
                      onPath && gameStyles.pathLinkCellInnerPath,
                      isEnd && gameStyles.pathLinkCellInnerEnd,
                      isUpcoming && !isEnd && gameStyles.pathLinkCellInnerUpcoming,
                    ]}
                  >
                    {onPath && step !== undefined ? (
                      <Text style={gameStyles.pathLinkStepLabel}>{step}</Text>
                    ) : null}
                    {order !== null ? (
                      order === finalCheckpointOrder ? (
                        <PathLinkFinalCheckpoint order={order} />
                      ) : (
                        <View style={gameStyles.pathLinkCheckpoint}>
                          <Text style={gameStyles.pathLinkCheckpointText}>{order}</Text>
                        </View>
                      )
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
};

export default PathLinkBoard;
export { BOARD_PADDING as PATH_LINK_BOARD_PADDING };