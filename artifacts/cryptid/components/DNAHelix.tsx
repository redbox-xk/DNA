import React, { useEffect } from "react";
import { View, StyleSheet, Platform } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
} from "react-native-reanimated";
import { DNA } from "@/constants/colors";

const STRAND_COLORS = [DNA.A, DNA.T, DNA.G, DNA.C];
const NODES = 12;
const AMPLITUDE = 28;
const NODE_SIZE = 8;
const CONNECTOR_WIDTH = 1.5;

interface DNANodeProps {
  index: number;
  progress: Animated.SharedValue<number>;
  colors: [string, string];
}

function DNANode({ index, progress, colors }: DNANodeProps) {
  const style1 = useAnimatedStyle(() => {
    const offset = (index / NODES) * Math.PI * 2;
    const t = progress.value + offset;
    const x = Math.sin(t) * AMPLITUDE;
    const y = interpolate(
      (Math.sin(t) + 1) / 2,
      [0, 1],
      [0.4, 1]
    );
    return {
      transform: [
        { translateX: x - NODE_SIZE / 2 },
        { scale: y },
      ],
      opacity: interpolate(y, [0.4, 1], [0.5, 1]),
    };
  });

  const style2 = useAnimatedStyle(() => {
    const offset = (index / NODES) * Math.PI * 2;
    const t = progress.value + offset + Math.PI;
    const x = Math.sin(t) * AMPLITUDE;
    const y = interpolate(
      (Math.sin(t) + 1) / 2,
      [0, 1],
      [0.4, 1]
    );
    return {
      transform: [
        { translateX: x - NODE_SIZE / 2 },
        { scale: y },
      ],
      opacity: interpolate(y, [0.4, 1], [0.5, 1]),
    };
  });

  const connectorStyle = useAnimatedStyle(() => {
    const offset = (index / NODES) * Math.PI * 2;
    const t = progress.value + offset;
    const x1 = Math.sin(t) * AMPLITUDE;
    const x2 = Math.sin(t + Math.PI) * AMPLITUDE;
    const width = Math.abs(x2 - x1);
    const leftX = Math.min(x1, x2);
    return {
      width: Math.max(width, 2),
      transform: [{ translateX: leftX }],
      opacity: 0.3,
    };
  });

  return (
    <View style={styles.nodeRow}>
      <Animated.View
        style={[
          styles.node,
          { backgroundColor: colors[0], width: NODE_SIZE, height: NODE_SIZE, borderRadius: NODE_SIZE / 2 },
          style1,
        ]}
      />
      <Animated.View
        style={[
          styles.connector,
          { backgroundColor: colors[0] + "60", height: CONNECTOR_WIDTH },
          connectorStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.node,
          { backgroundColor: colors[1], width: NODE_SIZE, height: NODE_SIZE, borderRadius: NODE_SIZE / 2 },
          style2,
        ]}
      />
    </View>
  );
}

interface Props {
  height?: number;
  speed?: number;
}

export default function DNAHelix({ height = 200, speed = 2000 }: Props) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (Platform.OS === "web") return;
    progress.value = withRepeat(
      withTiming(Math.PI * 2, {
        duration: speed,
        easing: Easing.linear,
      }),
      -1,
      false
    );
  }, []);

  const nodeHeight = height / NODES;

  return (
    <View style={[styles.container, { height }]}>
      {Array.from({ length: NODES }).map((_, i) => (
        <DNANode
          key={i}
          index={i}
          progress={progress}
          colors={[
            STRAND_COLORS[i % 4],
            STRAND_COLORS[(i + 2) % 4],
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 100,
    justifyContent: "space-evenly",
    alignItems: "center",
    overflow: "hidden",
  },
  nodeRow: {
    width: 100,
    height: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  node: {
    position: "absolute",
  },
  connector: {
    position: "absolute",
    height: 2,
  },
});
