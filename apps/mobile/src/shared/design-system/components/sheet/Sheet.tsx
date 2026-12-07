import type { ReactNode } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Modal as RNModal, Pressable, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  enablePanDownToClose?: boolean;
}

const SHEET_DISMISS_DISTANCE = 160;
const SHEET_VELOCITY_THRESHOLD = 800;

export function Sheet({
  visible,
  onClose,
  title,
  children,
  enablePanDownToClose = true,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(0);
  const startY = useSharedValue(0);

  const dismiss = () => {
    'worklet';
    // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value mutation in a worklet.
    translateY.value = withTiming(600, { duration: 200 }, (finished) => {
      if (finished) {
        runOnJS(onClose)();
      }
    });
  };

  const panGesture = Gesture.Pan()
    .enabled(enablePanDownToClose)
    .onStart(() => {
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value mutation in a worklet.
      startY.value = translateY.value;
    })
    .onUpdate((event) => {
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value mutation in a worklet.
      translateY.value = Math.max(0, startY.value + event.translationY);
    })
    .onEnd((event) => {
      if (
        translateY.value > SHEET_DISMISS_DISTANCE ||
        event.velocityY > SHEET_VELOCITY_THRESHOLD
      ) {
        dismiss();
      } else {
        // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value mutation in a worklet.
        translateY.value = withTiming(0, { duration: 150 });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => {
        // eslint-disable-next-line react-hooks/immutability -- reanimated shared value, must reset on show
        translateY.value = 0;
      }}
    >
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0 bg-black/50"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[animatedStyle, { paddingBottom: insets.bottom }]}
            className="max-h-[85%] rounded-t-2xl bg-white p-4"
          >
            <View className="mb-3 h-1 w-10 self-center rounded-full bg-gray-300" />
            {title ? (
              <Text className="mb-4 text-lg font-semibold text-gray-900">{title}</Text>
            ) : null}
            {children}
          </Animated.View>
        </GestureDetector>
      </View>
    </RNModal>
  );
}
