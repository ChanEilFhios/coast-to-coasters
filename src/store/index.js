import { configureStore } from '@reduxjs/toolkit';
import catalogReducer from './catalogSlice';
import householdReducer from './householdSlice';
import tripsReducer from './tripsSlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    household: householdReducer,
    catalog: catalogReducer,
    trips: tripsReducer,
    ui: uiReducer,
  },
});

export default store;

