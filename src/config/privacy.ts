import NetInfo from '@react-native-community/netinfo';
import { Alert, Linking } from 'react-native';

const hosting = 'https://salahlink-ffa10.web.app';
export const PRIVACY_POLICY_URL = hosting + '/privacy-policy';
export const ACCOUNT_DELETION_URL = hosting + '/delete-account';

export async function openPrivacyPage(url: string, title: string) {
  try {
    if (!/^https:\/\/[a-z0-9.-]+\/[\w/-]+$/i.test(url)) {
      throw new Error('Invalid privacy link');
    }
    const network = await NetInfo.fetch();
    if (
      network.isConnected === false ||
      network.isInternetReachable === false
    ) {
      Alert.alert(
        title,
        'Please check your internet connection and try again.',
      );
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert(title, 'Unable to open this page. Please try again.');
  }
}
