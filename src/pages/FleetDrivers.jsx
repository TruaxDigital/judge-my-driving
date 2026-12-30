import React from 'react';
import { LANDING } from '@/components/landing/content';
import LandingPage from '@/components/landing/LandingPage';

export default function FleetDrivers() {
  return <LandingPage content={LANDING.fleet} />;
}
