import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  StatusBar,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Rect,
  Circle,
  Path,
} from 'react-native-svg';
import { RootStackParamList } from '../../navigation/types';
import { Colors } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { CircularProgress } from '../../components/common/CircularProgress';
import { VipUpgradeBanner } from '../../components/profile/VipUpgradeBanner';

const VIP_BADGE_IMG = require('../../../assets/vip/vip_badge.png');

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MISSION_CARD_WIDTH = SCREEN_WIDTH - 32;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, mission, history, updateUser, logout } = useApp();
  const [vipModalVisible, setVipModalVisible] = useState(false);
  const isPremium = Boolean(user.isPremium);

  const handleCancelVip = () => {
    Alert.alert(
      'ยืนยันการยกเลิกสมาชิก',
      'คุณต้องการยกเลิกสมาชิก PlanKO VIP และกลับไปใช้แพ็กเกจ Standard Member ใช่หรือไม่?',
      [
        { text: 'ไม่ยกเลิก', style: 'cancel' },
        {
          text: 'ยืนยันการยกเลิก',
          style: 'destructive',
          onPress: () => {
            updateUser({ isPremium: false });
            setVipModalVisible(false);
            Alert.alert('ยกเลิกสมาชิกแล้ว', 'บัญชีของคุณกลับเป็น Standard Member เรียบร้อยแล้ว');
          },
        },
      ]
    );
  };

  const missionProgress =
    mission && mission.target > 0 ? mission.current / mission.target : 0.0;
  const missionPercentage = Math.round(missionProgress * 100);

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear().toString().slice(-2)}`;
    } catch {
      return isoString;
    }
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs', { screen: 'Home' });
    }
  };

  const handlePickImageFromLibrary = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow photo library access to change your profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.cancelled && 'uri' in result) {
        updateUser({ avatarUrl: result.uri });
        Alert.alert('Success', 'Profile photo updated successfully.');
      }
    } catch (error) {
      console.log('Error picking image:', error);
      Alert.alert('Error', 'Unable to select image.');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow camera access to take a profile picture.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.cancelled && 'uri' in result) {
        updateUser({ avatarUrl: result.uri });
        Alert.alert('Success', 'Profile photo updated successfully.');
      }
    } catch (error) {
      console.log('Error taking photo:', error);
      Alert.alert('Error', 'Unable to take photo.');
    }
  };

  const handleChoosePhotoSource = () => {
    Alert.alert(
      'Change Profile Photo',
      'Choose an option to upload your photo',
      [
        {
          text: 'Take Photo',
          onPress: handleTakePhoto,
        },
        {
          text: 'Choose from Library',
          onPress: handlePickImageFromLibrary,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor="#0084FF" />

      {/* 1. Header (Blue Bar) */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.headerBackBtn}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerTitleRow}>
          <Ionicons name="person" size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
          <Text style={styles.headerTitle}>Profile</Text>
        </View>

        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => navigation.navigate('Settings')}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          activeOpacity={0.7}
        >
          <Ionicons name="settings-outline" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Curved background decoration */}
      <View style={styles.topCurveBg} />

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. User Info Card */}
        <View style={[styles.userHeaderCard, isPremium && styles.userHeaderCardPremium]}>
          {/* Avatar with Camera Badge */}
          <View style={styles.avatarWrapper}>
            <TouchableOpacity
              style={styles.avatarContainer}
              activeOpacity={0.85}
              onPress={handleChoosePhotoSource}
            >
              {user.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Ionicons name="person-outline" size={42} color="#818CF8" />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cameraBadge}
              activeOpacity={0.8}
              onPress={handleChoosePhotoSource}
            >
              <Ionicons name="camera" size={13} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* User Details */}
          <View style={styles.userInfoCol}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            <TouchableOpacity
              style={[styles.memberBadge, isPremium && styles.premiumBadge]}
              activeOpacity={0.75}
              onPress={() => setVipModalVisible(true)}
            >
              {isPremium ? (
                <MaterialCommunityIcons name="crown" size={13} color="#D97706" style={{ marginRight: 4 }} />
              ) : (
                <Ionicons name="bookmark-outline" size={12} color="#0284C7" style={{ marginRight: 4 }} />
              )}
              <Text style={[styles.memberBadgeText, isPremium && styles.premiumBadgeText]}>
                {isPremium ? 'Premium Member' : 'Standard Member'}
              </Text>
              {isPremium && (
                <Ionicons name="chevron-forward" size={12} color="#B45309" style={{ marginLeft: 3 }} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* 2.5 VIP Member Upgrade Banner (hidden once subscribed) */}
        {!isPremium && (
          <VipUpgradeBanner
            onSubscribePress={() => setVipModalVisible(true)}
            onDetailsPress={() => setVipModalVisible(true)}
          />
        )}

        {/* 3. Active Mission Card (Gradient with Fluid Waves) */}
        <View style={styles.missionCard}>
          <Svg
            width={MISSION_CARD_WIDTH}
            height={160}
            viewBox={`0 0 ${MISSION_CARD_WIDTH} 160`}
            style={StyleSheet.absoluteFillObject}
          >
            <Defs>
              <SvgGradient id="profileMissionGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#0072FF" />
                <Stop offset="55%" stopColor="#0099FE" />
                <Stop offset="100%" stopColor="#00C4FF" />
              </SvgGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width={MISSION_CARD_WIDTH}
              height={160}
              rx="24"
              ry="24"
              fill="url(#profileMissionGrad)"
            />
            {/* Subtle fluid wave curves in background */}
            <Path
              d={`M ${MISSION_CARD_WIDTH * 0.25} 160 Q ${MISSION_CARD_WIDTH * 0.6} 20, ${MISSION_CARD_WIDTH} 50 L ${MISSION_CARD_WIDTH} 160 Z`}
              fill="rgba(255, 255, 255, 0.12)"
            />
            <Path
              d={`M ${MISSION_CARD_WIDTH * 0.45} 160 Q ${MISSION_CARD_WIDTH * 0.75} 45, ${MISSION_CARD_WIDTH} 85 L ${MISSION_CARD_WIDTH} 160 Z`}
              fill="rgba(255, 255, 255, 0.14)"
            />
            <Circle
              cx={MISSION_CARD_WIDTH - 25}
              cy={80}
              r={65}
              fill="rgba(255, 255, 255, 0.06)"
            />
          </Svg>

          <View style={styles.missionCardInner}>
            <View style={styles.missionTopRow}>
              {/* Dumbbell Badge */}
              <View style={styles.missionIconWrapper}>
                <MaterialIcons name="fitness-center" size={24} color="#FFFFFF" />
              </View>

              <View style={styles.missionTitleCol}>
                <Text style={styles.missionTitle}>
                  {mission ? mission.programName : '7-Day Core Foundation'}
                </Text>
                <View style={styles.missionStatusBadge}>
                  <Text style={styles.missionStatusBadgeText}>
                    {mission?.status || 'ACTIVE'}
                  </Text>
                </View>
              </View>

              <CircularProgress
                size={56}
                strokeWidth={6}
                progress={missionProgress > 0 ? missionProgress : 0.43}
                color="#FFFFFF"
                backgroundColor="rgba(255, 255, 255, 0.25)"
                centerText={`${missionProgress > 0 ? missionPercentage : 43}%`}
                textColor="#FFFFFF"
                fontSize={13}
              />
            </View>

            <View style={styles.divider} />

            {/* Stats Sub-row (Flame & Calendar) */}
            <View style={styles.missionStatsRow}>
              {/* Start Date */}
              <View style={styles.missionStatBox}>
                <Ionicons name="flame" size={20} color="#BAE6FD" style={{ marginRight: 8 }} />
                <View>
                  <Text style={styles.missionStatLabel}>Started</Text>
                  <Text style={styles.missionStatVal}>
                    {mission ? formatDate(mission.startAt) : '9/20/26'}
                  </Text>
                </View>
              </View>

              <View style={styles.statsDivider} />

              {/* Completed Days */}
              <View style={styles.missionStatBox}>
                <Ionicons name="calendar-outline" size={19} color="#BAE6FD" style={{ marginRight: 8 }} />
                <View>
                  <Text style={styles.missionStatLabel}>Completed</Text>
                  <Text style={styles.missionStatVal}>
                    {mission ? `${mission.current} days` : '3 days'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 4. Body Stats Grid (2x2) */}
        <View style={styles.statsGrid}>
          {/* Height */}
          <View style={styles.statGridCard}>
            <View style={[styles.statIconCircle, { backgroundColor: '#E0F2FE' }]}>
              <Ionicons name="body-outline" size={22} color="#0284C7" />
            </View>
            <View style={styles.statTextCol}>
              <Text style={styles.statGridLabel}>Height</Text>
              <Text style={styles.statGridVal}>{user.height} cm</Text>
            </View>
          </View>

          {/* Weight */}
          <View style={styles.statGridCard}>
            <View style={[styles.statIconCircle, { backgroundColor: '#E0F2FE' }]}>
              <MaterialCommunityIcons name="scale-bathroom" size={22} color="#0284C7" />
            </View>
            <View style={styles.statTextCol}>
              <Text style={styles.statGridLabel}>Weight</Text>
              <Text style={styles.statGridVal}>{user.weight} Kg</Text>
            </View>
          </View>

          {/* Age */}
          <View style={styles.statGridCard}>
            <View style={[styles.statIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Ionicons name="hourglass-outline" size={20} color="#4F46E5" />
            </View>
            <View style={styles.statTextCol}>
              <Text style={styles.statGridLabel}>Age</Text>
              <Text style={styles.statGridVal}>{user.age} yrs</Text>
            </View>
          </View>

          {/* Gender */}
          <View style={styles.statGridCard}>
            <View style={[styles.statIconCircle, { backgroundColor: '#E0F2FE' }]}>
              <Ionicons name="male-outline" size={22} color="#0284C7" />
            </View>
            <View style={styles.statTextCol}>
              <Text style={styles.statGridLabel}>Gender</Text>
              <Text style={styles.statGridVal}>{user.gender}</Text>
            </View>
          </View>
        </View>

        {/* 5. Workout History Timeline */}
        <View style={styles.historyHeaderRow}>
          <View style={styles.historyHeaderLeft}>
            <Ionicons name="time-outline" size={24} color="#0084FF" style={{ marginRight: 6 }} />
            <Text style={styles.historyTitle}>History</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('WorkoutHistory')}
            style={styles.seeAllBtn}
          >
            <Text style={styles.historySeeAll}>View All</Text>
            <Ionicons name="chevron-forward" size={16} color="#0084FF" style={{ marginLeft: 2 }} />
          </TouchableOpacity>
        </View>

        <View style={styles.historyList}>
          {history.slice(0, 4).map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.historyCard}
              activeOpacity={0.7}
              onPress={() => Alert.alert(item.planName, `Score: ${item.score}\nDuration: ${Math.round(item.duration / 60)} mins\nCalories: ${item.kcal} Cal\nDate: ${formatDate(item.createdAt)}`)}
            >
              <View style={styles.historyIconWrapper}>
                <MaterialIcons name="fitness-center" size={24} color="#0084FF" />
              </View>
              <View style={styles.historyInfo}>
                <Text style={styles.historyPlanTitle}>{item.planName}</Text>
                <Text style={styles.historyScoreRow}>
                  {item.score} pts • {Math.round(item.duration / 60)} mins ({item.kcal} Cal)
                </Text>
                <View style={styles.historyDateRow}>
                  <Ionicons name="calendar-outline" size={13} color="#94A3B8" style={{ marginRight: 4 }} />
                  <Text style={styles.historyDate}>{formatDate(item.createdAt)}</Text>
                </View>
              </View>
              <View style={styles.historyChevronCircle}>
                <Ionicons name="chevron-forward" size={16} color="#0084FF" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* VIP Member Upgrade Modal */}
      <Modal
        visible={vipModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setVipModalVisible(false)}
      >
        <View style={styles.vipModalOverlay}>
          <View style={styles.vipModalCard}>
            <TouchableOpacity
              style={styles.vipModalCloseBtn}
              onPress={() => setVipModalVisible(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>

            <Image
              source={VIP_BADGE_IMG}
              style={styles.vipModalBadgeImg}
              resizeMode="contain"
            />
            <Text style={styles.vipModalTitle}>
              {isPremium ? 'PlanKO Premium Member' : 'PlanKO VIP Member'}
            </Text>
            <Text style={styles.vipModalSub}>
              {isPremium
                ? 'คุณกำลังใช้งานแพ็กเกจ Premium พร้อมสิทธิพิเศษครบทุกฟีเจอร์'
                : 'ปลดล็อกฟีเจอร์พิเศษ เพื่อการออกกำลังกายที่ดีกว่าเดิม!'}
            </Text>

            <View style={styles.vipModalPriceBox}>
              <Text style={styles.vipModalPriceLabel}>
                {isPremium ? 'สถานะปัจจุบัน: กำลังใช้งาน' : 'เริ่มต้นเพียง'}
              </Text>
              <Text style={styles.vipModalPriceValue}>149.- / เดือน</Text>
            </View>

            <View style={styles.vipModalFeatures}>
              <View style={styles.vipModalFeatureRow}>
                <Ionicons name="checkmark-circle" size={20} color="#F59E0B" />
                <Text style={styles.vipModalFeatureText}>ดูสถิติแบบละเอียดขึ้น</Text>
              </View>
              <View style={styles.vipModalFeatureRow}>
                <Ionicons name="checkmark-circle" size={20} color="#F59E0B" />
                <Text style={styles.vipModalFeatureText}>รับคำแนะนำ AI ส่วนตัว</Text>
              </View>
              <View style={styles.vipModalFeatureRow}>
                <Ionicons name="checkmark-circle" size={20} color="#F59E0B" />
                <Text style={styles.vipModalFeatureText}>ไม่มีโฆษณา</Text>
              </View>
            </View>

            {isPremium ? (
              <TouchableOpacity
                style={styles.vipModalCancelBtn}
                activeOpacity={0.8}
                onPress={handleCancelVip}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={20}
                  color="#DC2626"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.vipModalCancelText}>ยกเลิกสมาชิก VIP</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.vipModalConfirmBtn}
                activeOpacity={0.85}
                onPress={() => {
                  updateUser({ isPremium: true });
                  setVipModalVisible(false);
                  Alert.alert(
                    'ยินดีด้วย! 🎉',
                    'คุณได้อัปเกรดเป็น Premium Member เรียบร้อยแล้ว'
                  );
                }}
              >
                <MaterialCommunityIcons
                  name="crown"
                  size={20}
                  color="#451A03"
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.vipModalConfirmText}>สมัครสมาชิก VIP (149.-/เดือน)</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0084FF',
  },
  topHeader: {
    height: 58,
    backgroundColor: '#0084FF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
  },
  topCurveBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: '#0084FF',
  },
  scrollContainer: {
    flexGrow: 1,
    backgroundColor: '#EDF4FE',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 40,
  },
  userHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  userHeaderCardPremium: {
    marginBottom: 18,
  },
  premiumBadge: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  premiumBadgeText: {
    color: '#B45309',
    fontWeight: '700',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 14,
  },
  avatarContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EEF2FF',
    borderWidth: 2,
    borderColor: '#E0E7FF',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 36,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0084FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userInfoCol: {
    flex: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  userEmail: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  memberBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0284C7',
  },
  missionCard: {
    borderRadius: 24,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.38)',
    shadowColor: '#0072FF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
    position: 'relative',
  },
  missionCardInner: {
    padding: 18,
  },
  missionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  missionIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  missionTitleCol: {
    flex: 1,
    marginRight: 8,
  },
  missionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  missionStatusBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  missionStatusBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginVertical: 14,
  },
  missionStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  missionStatBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statsDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginHorizontal: 8,
  },
  missionStatLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  missionStatVal: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statGridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8F1FC',
    marginBottom: 12,
    shadowColor: '#0084FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  statIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  statTextCol: {
    flex: 1,
  },
  statGridLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 2,
  },
  statGridVal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  historyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historySeeAll: {
    fontSize: 14,
    color: '#0084FF',
    fontWeight: '600',
  },
  historyList: {
    marginBottom: 20,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8F1FC',
    shadowColor: '#0084FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  historyIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EBF5FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyPlanTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 2,
  },
  historyScoreRow: {
    fontSize: 13,
    color: '#0084FF',
    fontWeight: '600',
    marginBottom: 3,
  },
  historyDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyDate: {
    fontSize: 11,
    color: '#94A3B8',
  },
  historyChevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EBF4FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  logoutButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: '#FFF0F0',
    borderWidth: 1,
    borderColor: '#FFE0E0',
    marginBottom: 20,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  editModalContent: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  editModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  editModalInput: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    marginVertical: 16,
    textAlign: 'center',
    color: '#1E293B',
    fontWeight: 'bold',
  },
  editModalBtnsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  cancelBtnText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
  },
  saveWeightBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#0084FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  vipModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  vipModalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  vipModalCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vipModalBadgeImg: {
    width: 96,
    height: 64,
    marginBottom: 8,
  },
  vipModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 6,
  },
  vipModalSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  vipModalPriceBox: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
  },
  vipModalPriceLabel: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '600',
  },
  vipModalPriceValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#312E81',
    marginTop: 2,
  },
  vipModalFeatures: {
    width: '100%',
    marginBottom: 20,
  },
  vipModalFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  vipModalFeatureText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
    marginLeft: 10,
  },
  vipModalConfirmBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FACC15',
    borderWidth: 1.5,
    borderColor: '#FEF08A',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  vipModalConfirmText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#451A03',
  },
  vipModalCancelBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vipModalCancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
  },
  saveWeightBtnText: {
    fontSize: 15,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
