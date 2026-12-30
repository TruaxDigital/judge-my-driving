import React from 'react';
import { LANDING } from '@/components/landing/content';
import LandingPage from '@/components/landing/LandingPage';

export default function GetStarted() {
  return <LandingPage content={LANDING.everyone} />;
}
