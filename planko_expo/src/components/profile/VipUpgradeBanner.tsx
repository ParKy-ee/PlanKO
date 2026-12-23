import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  RadialGradient,
  Stop,
  Rect,
  Path,
  Circle,
} from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32;
const CARD_HEIGHT = 216;

const VIP_MASCOT = require('../../../assets/vip/vip_mascot.png');
const VIP_CROWN = require('../../../assets/vip/vip_crown.png');

interface VipUpgradeBannerProps {
  onSubscribePress: () => void;
  onDetailsPress: () => void;
}

const VIP_BENEFITS = [
  'ดูสถิติแบบละเอียดขึ้น',
  'รับคำแนะนำ AI ส่วนตัว',
  'ไม่มีโฆษณา',
];

export const VipUpgradeBanner: React.FC<VipUpgradeBannerProps> = ({
  onSubscribePress,
  onDetailsPress,
}) => {
  return (
    <View style={styles.outerWrapper}>
      <View style={styles.cardShadowContainer}>
        {/* Clipped Gradient, Glossy Bottom Lip & Sparkle Background */}
        <View style={styles.bgClip}>
          <Svg
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              {/* Main Deep Royal Blue -> Periwinkle -> Soft Lavender Gradient */}
              <SvgGradient id="vipBgGrad" x1="0" y1="0.25" x2="1" y2="0.35">
                <Stop offset="0%" stopColor="#1749E8" />
                <Stop offset="36%" stopColor="#2F62F6" />
                <Stop offset="64%" stopColor="#857BF6" />
                <Stop offset="100%" stopColor="#DDD5FF" />
              </SvgGradient>

              {/* Soft Diagonal Blue Highlight Sweep */}
              <SvgGradient id="diagSweep" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#60A5FA" stopOpacity="0.35" />
                <Stop offset="100%" stopColor="#A78BFA" stopOpacity="0.08" />
              </SvgGradient>

              {/* Bright Aura Behind Mascot */}
              <RadialGradient
                id="mascotGlow"
                cx="72%"
                cy="44%"
                rx="38%"
                ry="54%"
              >
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
                <Stop offset="52%" stopColor="#E4DCFF" stopOpacity="0.48" />
                <Stop offset="100%" stopColor="#8B7CF6" stopOpacity="0" />
              </RadialGradient>

              {/* Glossy Icy-Blue Bottom Shelf */}
              <SvgGradient id="bottomShelfGrad" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
                <Stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.82" />
                <Stop offset="100%" stopColor="#60A5FA" stopOpacity="0.72" />
              </SvgGradient>

              {/* Soft Purple-Pink Glow Under Mascot Hoodie */}
              <SvgGradient id="hoodieMist" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#C4B5FD" stopOpacity="0" />
                <Stop offset="45%" stopColor="#A78BFA" stopOpacity="0.55" />
                <Stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.75" />
              </SvgGradient>
            </Defs>

            {/* Base Card Fill */}
            <Rect
              x="0"
              y="0"
              width={CARD_WIDTH}
              height={CARD_HEIGHT}
              rx="22"
              ry="22"
              fill="url(#vipBgGrad)"
            />

            {/* Diagonal Light Ribbon Across Card */}
            <Path
              d={`M ${CARD_WIDTH * 0.22} ${CARD_HEIGHT} Q ${CARD_WIDTH * 0.52} 65, ${CARD_WIDTH} 16 L ${CARD_WIDTH} ${CARD_HEIGHT} Z`}
              fill="url(#diagSweep)"
            />

            {/* Luminous Glow Behind Mascot */}
            <Rect
              x="0"
              y="0"
              width={CARD_WIDTH}
              height={CARD_HEIGHT}
              fill="url(#mascotGlow)"
            />

            {/* Soft Misty Cloud Shelf Under Mascot (Right Side) */}
            <Path
              d={`M ${CARD_WIDTH * 0.42} ${CARD_HEIGHT - 56} Q ${CARD_WIDTH * 0.72} ${CARD_HEIGHT - 74}, ${CARD_WIDTH} ${CARD_HEIGHT - 56} L ${CARD_WIDTH} ${CARD_HEIGHT - 20} L ${CARD_WIDTH * 0.42} ${CARD_HEIGHT - 20} Z`}
              fill="url(#hoodieMist)"
            />

            {/* Glossy Icy-Blue Bottom Wave Lip */}
            <Path
              d={`M 0 ${CARD_HEIGHT - 36} Q ${CARD_WIDTH * 0.25} ${CARD_HEIGHT - 44}, ${CARD_WIDTH * 0.5} ${CARD_HEIGHT - 34} T ${CARD_WIDTH} ${CARD_HEIGHT - 38} L ${CARD_WIDTH} ${CARD_HEIGHT} L 0 ${CARD_HEIGHT} Z`}
              fill="url(#bottomShelfGrad)"
            />
            <Path
              d={`M 0 ${CARD_HEIGHT - 16} Q ${CARD_WIDTH * 0.5} ${CARD_HEIGHT - 30}, ${CARD_WIDTH} ${CARD_HEIGHT - 16} L ${CARD_WIDTH} ${CARD_HEIGHT} L 0 ${CARD_HEIGHT} Z`}
              fill="rgba(255, 255, 255, 0.22)"
            />

            {/* Decorative 4-Point Sparkles (Matching Reference) */}
            <Path
              d={`M ${CARD_WIDTH * 0.43} 14 L ${CARD_WIDTH * 0.43 + 2.2} 19 L ${CARD_WIDTH * 0.43 + 7} 21.2 L ${CARD_WIDTH * 0.43 + 2.2} 23.4 L ${CARD_WIDTH * 0.43} 28.4 L ${CARD_WIDTH * 0.43 - 2.2} 23.4 L ${CARD_WIDTH * 0.43 - 7} 21.2 L ${CARD_WIDTH * 0.43 - 2.2} 19 Z`}
              fill="#BAE6FD"
              opacity={0.95}
            />
            <Path
              d={`M ${CARD_WIDTH * 0.48} 102 L ${CARD_WIDTH * 0.48 + 2.5} 108 L ${CARD_WIDTH * 0.48 + 8.5} 110.5 L ${CARD_WIDTH * 0.48 + 2.5} 113 L ${CARD_WIDTH * 0.48} 119 L ${CARD_WIDTH * 0.48 - 2.5} 113 L ${CARD_WIDTH * 0.48 - 8.5} 110.5 L ${CARD_WIDTH * 0.48 - 2.5} 108 Z`}
              fill="#E0F2FE"
              opacity={0.95}
            />
            <Path
              d={`M ${CARD_WIDTH * 0.53} 122 L ${CARD_WIDTH * 0.53 + 1.6} 125.5 L ${CARD_WIDTH * 0.53 + 5} 127 L ${CARD_WIDTH * 0.53 + 1.6} 128.5 L ${CARD_WIDTH * 0.53} 132 L ${CARD_WIDTH * 0.53 - 1.6} 128.5 L ${CARD_WIDTH * 0.53 - 5} 127 L ${CARD_WIDTH * 0.53 - 1.6} 125.5 Z`}
              fill="#FEF08A"
              opacity={0.95}
            />
            <Path
              d={`M ${CARD_WIDTH - 22} ${CARD_HEIGHT - 28} L ${CARD_WIDTH - 20} ${CARD_HEIGHT - 23} L ${CARD_WIDTH - 15} ${CARD_HEIGHT - 21} L ${CARD_WIDTH - 20} ${CARD_HEIGHT - 19} L ${CARD_WIDTH - 22} ${CARD_HEIGHT - 14} L ${CARD_WIDTH - 24} ${CARD_HEIGHT - 19} L ${CARD_WIDTH - 29} ${CARD_HEIGHT - 21} L ${CARD_WIDTH - 24} ${CARD_HEIGHT - 23} Z`}
              fill="#E0F2FE"
              opacity={0.95}
            />
            <Circle cx={CARD_WIDTH * 0.36} cy={14} r={2} fill="#FFFFFF" opacity={0.9} />
            <Circle cx={16} cy={156} r={2} fill="#BAE6FD" opacity={0.85} />

            {/* Yellow Excitement Accent Lines on LEFT of Mascot */}
            <Path
              d={`M ${CARD_WIDTH - 188} 20 L ${CARD_WIDTH - 174} 32 L ${CARD_WIDTH - 181} 37 L ${CARD_WIDTH - 193} 26 Z`}
              fill="#FDE047"
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
            <Path
              d={`M ${CARD_WIDTH - 190} 42 L ${CARD_WIDTH - 177} 43 L ${CARD_WIDTH - 178} 49 L ${CARD_WIDTH - 191} 48 Z`}
              fill="#FDE047"
              stroke="#FFFFFF"
              strokeWidth={1}
            />

            {/* Yellow Excitement Accent Lines on RIGHT of Mascot */}
            <Path
              d={`M ${CARD_WIDTH - 34} 66 L ${CARD_WIDTH - 18} 59 L ${CARD_WIDTH - 16} 67 L ${CARD_WIDTH - 32} 73 Z`}
              fill="#FDE047"
              stroke="#FFFFFF"
              strokeWidth={1.2}
            />
            <Path
              d={`M ${CARD_WIDTH - 32} 81 L ${CARD_WIDTH - 18} 81 L ${CARD_WIDTH - 18} 87 L ${CARD_WIDTH - 32} 87 Z`}
              fill="#FDE047"
              stroke="#FFFFFF"
              strokeWidth={1}
            />
          </Svg>
        </View>

        {/* Left Column: Title, Subtitle, Bullet Benefits */}
        <View style={styles.leftContent}>
          {/* Row 1: Crown + Upgrade to */}
          <View style={styles.upgradeRow}>
            <Image source={VIP_CROWN} style={styles.titleCrown} resizeMode="contain" />
            <Text style={styles.upgradeToText}>Upgrade to</Text>
          </View>

          {/* Row 2: VIP Member! */}
          <View style={styles.vipTitleRow}>
            <Text style={styles.vipGoldText}>VIP</Text>
            <Text style={styles.memberWhiteText}> Member!</Text>
          </View>

          {/* Subtitle with Gold Highlight on 'ฟีเจอร์พิเศษ' */}
          <Text style={styles.subtitleText}>
            {'ปลดล็อก'}
            <Text style={styles.subtitleGoldText}>ฟีเจอร์พิเศษ</Text>
            {'\nเพื่อการออกกำลังกายที่ดีกว่าเดิม!'}
          </Text>

          {/* 3 Feature Checkmarks */}
          <View style={styles.benefitsList}>
            {VIP_BENEFITS.map((benefit) => (
              <View key={benefit} style={styles.benefitRow}>
                <View style={styles.checkCircle}>
                  <Ionicons name="checkmark" size={9.5} color="#FFFFFF" />
                </View>
                <Text style={styles.benefitText} numberOfLines={1}>
                  {benefit}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Right Side: Pop-out Husky Mascot (tucked right behind the golden CTA button) */}
        <View style={styles.mascotImage} pointerEvents="none">
          <Image
            source={VIP_MASCOT}
            style={styles.mascotInnerImg}
            resizeMode="contain"
          />
        </View>

        {/* Top-Right Pop-out Price Badge */}
        <View style={styles.priceBadge} pointerEvents="none">
          <Svg
            width={84}
            height={42}
            viewBox="0 0 84 42"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <SvgGradient id="priceBadgeGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#7C3AED" />
                <Stop offset="100%" stopColor="#4F46E5" />
              </SvgGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="84"
              height="42"
              rx="14"
              ry="14"
              fill="url(#priceBadgeGrad)"
            />
          </Svg>
          <Text style={styles.priceTopText}>เริ่มต้นเพียง</Text>
          <View style={styles.priceBottomRow}>
            <Text style={styles.priceAmountText}>149.-</Text>
            <Text style={styles.priceUnitText}>/เดือน</Text>
          </View>
        </View>

        {/* Bottom-Right Gold VIP Tag (overlapping mascot's right hoodie/tail) */}
        <View style={styles.vipPillTag} pointerEvents="none">
          <Svg
            width={52}
            height={27}
            viewBox="0 0 52 27"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <SvgGradient id="vipTagGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FEF08A" />
                <Stop offset="48%" stopColor="#F59E0B" />
                <Stop offset="100%" stopColor="#D97706" />
              </SvgGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="52"
              height="27"
              rx="9"
              ry="9"
              fill="url(#vipTagGrad)"
            />
          </Svg>
          <Text style={styles.vipPillTagText}>VIP</Text>
        </View>

        {/* Bottom Center: Golden CTA Button + Details Link INSIDE the card */}
        <View style={styles.bottomCtaOverlay}>
          <TouchableOpacity
            style={styles.subscribeBtn}
            activeOpacity={0.85}
            onPress={onSubscribePress}
          >
            <Svg
              width={200}
              height={40}
              viewBox="0 0 200 40"
              style={StyleSheet.absoluteFill}
            >
              <Defs>
                <SvgGradient id="ctaGoldGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FEF9C3" />
                  <Stop offset="35%" stopColor="#FDE047" />
                  <Stop offset="100%" stopColor="#F59E0B" />
                </SvgGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="200"
                height="40"
                rx="20"
                ry="20"
                fill="url(#ctaGoldGrad)"
              />
            </Svg>
            <MaterialCommunityIcons
              name="crown"
              size={19}
              color="#5C330A"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.subscribeBtnText}>สมัครสมาชิก VIP</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color="#5C330A"
              style={{ marginLeft: 4 }}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.detailsPill}
            activeOpacity={0.75}
            onPress={onDetailsPress}
          >
            <Text style={styles.detailsPillText}>ดูรายละเอียดเพิ่มเติม</Text>
            <Ionicons
              name="chevron-forward"
              size={11}
              color="#1E3A8A"
              style={{ marginLeft: 2 }}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    marginTop: 14,
    marginBottom: 16,
    position: 'relative',
    overflow: 'visible',
  },
  cardShadowContainer: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 22,
    position: 'relative',
    overflow: 'visible',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
  },
  bgClip: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  leftContent: {
    paddingTop: 11,
    paddingLeft: 15,
    paddingRight: 144,
    zIndex: 5,
  },
  upgradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: -3,
  },
  titleCrown: {
    width: 28,
    height: 22,
    marginRight: 5,
    transform: [{ rotate: '-8deg' }],
  },
  upgradeToText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    textShadowColor: 'rgba(15, 23, 42, 0.5)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 3,
  },
  vipTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 3,
  },
  vipGoldText: {
    fontSize: 25,
    fontWeight: '900',
    color: '#FDE047',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(120, 53, 15, 0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  memberWhiteText: {
    fontSize: 21,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: 'rgba(30, 58, 138, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  subtitleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F8FAFC',
    lineHeight: 15.5,
    marginBottom: 6,
    textShadowColor: 'rgba(15, 23, 42, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  subtitleGoldText: {
    color: '#FDE047',
    fontWeight: '800',
  },
  benefitsList: {
    marginTop: 1,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  checkCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F59E0B',
    borderWidth: 1,
    borderColor: '#FEF08A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  benefitText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#FFFFFF',
    textShadowColor: 'rgba(15, 23, 42, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1.5,
  },
  mascotImage: {
    position: 'absolute',
    right: 48,
    top: -22,
    width: 132,
    height: 178,
    zIndex: 6,
  },
  mascotInnerImg: {
    width: '100%',
    height: '100%',
  },
  priceBadge: {
    position: 'absolute',
    top: -20,
    right: -4,
    width: 84,
    height: 42,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    shadowColor: '#4C1D95',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 9,
  },
  priceTopText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#E0E7FF',
    lineHeight: 13,
  },
  priceBottomRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceAmountText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FDE047',
    lineHeight: 17,
  },
  priceUnitText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 1,
  },
  vipPillTag: {
    position: 'absolute',
    right: 12,
    bottom: 58,
    width: 52,
    height: 27,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFBEB',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.38,
    shadowRadius: 5,
    elevation: 7,
    zIndex: 8,
  },
  vipPillTagText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.8,
    textShadowColor: 'rgba(146, 64, 14, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bottomCtaOverlay: {
    position: 'absolute',
    bottom: 3,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  subscribeBtn: {
    width: 200,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FEF9C3',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  subscribeBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#451A03',
  },
  detailsPill: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(186, 230, 253, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.75)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  detailsPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#1E3A8A',
  },
});
