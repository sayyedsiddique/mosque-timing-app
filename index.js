import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
import notifee from '@notifee/react-native';
import {handleNotificationEvent} from './src/services/notificationInbox';

import {registerTimingBackground} from './src/services/timingAlerts';

registerTimingBackground();
notifee.onBackgroundEvent(handleNotificationEvent);
AppRegistry.registerComponent(appName, () => App);
