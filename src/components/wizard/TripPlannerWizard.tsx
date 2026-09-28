'use client';

import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Compass, Leaf, MapPinned, Plane, Sparkles, Utensils } from 'lucide-react';

import CityCard from '@/src/components/cards/CityCard';
import CityDetailDialog from '@/src/components/cards/CityDetailDialog';
import StateCard from '@/src/components/cards/StateCard';
import TripMap, { type PlaceDetails } from '@/src/components/map/TripMap';
import { DIETARY_OPTIONS, OCCASION_OPTIONS, PACE_OPTIONS, TRIP_VIBES } from '@/src/lib/trip-planner/options';
import type { RecommendedState, TripContext, TripRecommendations, TripRequest } from '@/src/lib/trip-planner/schema';
import { getPlaceDetails } from '@/src/services/google-places';

const progressSteps = ['Destination', 'Your style', 'Trip details'];
const dayMilliseconds = 86_400_000;

type ConversationMessage = {
  id: number;
  sender: 'user' | 'ai';
  text: string;
  widget?: { type: 'STATE_CAROUSEL'; states: RecommendedState[] } | null;
};

const initialConversation: ConversationMessage[] = [{
  id: 1,
  sender: 'ai',
  text: 'Tell me where you’re going and what you have in mind. You can use the planner or just describe the trip.',
}];

function tripLength(startDate: string, endDate: string): { days: number; nights: number } | null {
  if (!startDate || !endDate) {
    return null;
  }
  const nights = Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / dayMilliseconds);
  return nights >= 0 ? { days: nights + 1, nights } : null;
}

function endDateForTripLength(startDate: string, days: number): string {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days - 1);
  return date.toISOString().slice(0, 10);
}

function todayAsInputValue(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function TripPlannerWizard() {
  const [step, setStep] = useState(0);
  const [tripContext, setTripContext] = useState<TripContext>({ vibes: [], dietary: [] });
  const [messages, setMessages] = useState<ConversationMessage[]>(initialConversation);
  const [chatInput, setChatInput] = useState('');
  const [isChatSending, setIsChatSending] = useState(false);
  const [recommendations, setRecommendations] = useState<TripRecommendations | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedStateName, setSelectedStateName] = useState<string | null>(null);
  const [focusedStateName, setFocusedStateName] = useState<string | null>(null);
  const [focusedCity, setFocusedCity] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [statePlaces, setStatePlaces] = useState<Record<string, PlaceDetails>>({});
  const [cityPlaces, setCityPlaces] = useState<Record<string, PlaceDetails>>({});
  const [attractionPlaces, setAttractionPlaces] = useState<Record<string, PlaceDetails>>({});

  const country = tripContext.country ?? '';
  const vibes = tripContext.vibes ?? [];
  const dietary = tripContext.dietary ?? [];
  const occasion = tripContext.occasion ?? '';
  const pace = tripContext.pace ?? '';
  const startDate = tripContext.startDate ?? '';
  const endDate = tripContext.endDate ?? '';
  const setCountry = (value: string) => setTripContext((current) => ({ ...current, country: value }));
  const setOccasion = (value: TripContext['occasion'] | '') => setTripContext((current) => ({ ...current, occasion: value || undefined }));
  const setPace = (value: TripContext['pace'] | '') => setTripContext((current) => ({ ...current, pace: value || undefined }));
  const setStartDate = (value: string) => setTripContext((current) => {
    const nextEndDate = value && current.tripDurationDays
      ? endDateForTripLength(value, current.tripDurationDays)
      : current.endDate;
    const nextDuration = value && nextEndDate ? tripLength(value, nextEndDate)?.days : undefined;
    return {
      ...current,
      startDate: value || undefined,
      endDate: nextEndDate,
      tripDurationDays: nextDuration ?? current.tripDurationDays,
    };
  });
  const setEndDate = (value: string) => setTripContext((current) => {
    const nextDuration = current.startDate && value ? tripLength(current.startDate, value)?.days : undefined;
    return {
      ...current,
      endDate: value || undefined,
      tripDurationDays: nextDuration ?? current.tripDurationDays,
    };
  });

  const duration = useMemo(() => tripLength(startDate, endDate), [startDate, endDate]);
  const selectedState = recommendations?.recommendedStates.find((state) => state.stateName === selectedStateName) ?? null;
  const mapCities = useMemo(
    () => selectedState?.cities ?? recommendations?.recommendedStates.flatMap((state) => state.cities) ?? [],
    [recommendations, selectedState],
  );
  const selectedCityData = selectedState?.cities.find((city) => city.cityName === selectedCity) ?? null;
  const focusedCityData = mapCities.find((city) => city.cityName === (selectedCity ?? focusedCity)) ?? null;

  useEffect(() => {
    if (!recommendations) {
      return;
    }
    let active = true;
    void Promise.all(recommendations.recommendedStates.map(async (state) => [
      state.stateName,
      await getPlaceDetails(state.photoSearchQuery) ?? {},
    ] as const)).then((entries) => {
      if (active) setStatePlaces(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [recommendations]);

  const toggleVibe = (value: TripRequest['vibes'][number]) => {
    setTripContext((current) => ({
      ...current,
      vibes: (current.vibes ?? []).includes(value)
        ? (current.vibes ?? []).filter((item) => item !== value)
        : [...(current.vibes ?? []), value],
    }));
  };

  const toggleDiet = (value: TripRequest['dietary'][number]) => {
    setTripContext((current) => ({
      ...current,
      dietary: (current.dietary ?? []).includes(value)
        ? (current.dietary ?? []).filter((item) => item !== value)
        : [...(current.dietary ?? []), value],
    }));
  };

  const handleFreeTextSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const messageText = chatInput.trim();
    if (!messageText || isChatSending || isLoading) return;

    setChatInput('');
    setIsChatSending(true);
    setMessages((current) => [...current, { id: Date.now(), sender: 'user', text: messageText }]);
    try {
      const response = await fetch('/api/trip-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageText, tripContext }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.error === 'string' ? result.error : 'Unable to update trip details.');
      }

      const nextContext = result.tripContext as TripContext;
      setTripContext(nextContext);
      setStep(result.activeStep === 'DESTINATION' ? 0 : result.activeStep === 'STYLE' ? 1 : 2);
      if (result.uiWidget?.type === 'STATE_CAROUSEL' && Array.isArray(result.recommendedStates)) {
        const tripRecommendations = {
          tripDetails: result.tripDetails,
          recommendedStates: result.recommendedStates,
        } as TripRecommendations;
        const widget = { type: 'STATE_CAROUSEL' as const, states: result.uiWidget.states as RecommendedState[] };
        setRecommendations(tripRecommendations);
        setStatePlaces({});
        setSelectedStateName(null);
        setSelectedCity(null);
        setMessages((current) => [...current, { id: Date.now() + 1, sender: 'ai', text: result.messageText, widget }]);
      } else {
        setMessages((current) => [...current, { id: Date.now() + 1, sender: 'ai', text: result.messageText }]);
      }
    } catch {
      setMessages((current) => [...current, {
        id: Date.now() + 1,
        sender: 'ai',
        text: 'I couldn’t read that trip detail right now. Your existing trip context is unchanged; please try again.',
      }]);
    } finally {
      setIsChatSending(false);
    }
  };

  const submitPlan = async () => {
    if (!occasion || !pace || !duration || isLoading) {
      return;
    }
    setError('');
    setIsLoading(true);
    const request: TripRequest = {
      country: country.trim(),
      region: tripContext.region,
      vibes,
      dietary,
      travelerType: tripContext.travelerType,
      occasion,
      pace,
      startDate,
      endDate,
    };
    const summary = `${request.country}${request.region ? `, ${request.region}` : ''}${vibes.length ? `; ${vibes.join(', ')}` : ''}`;
    setMessages((current) => [...current, { id: Date.now(), sender: 'user', text: summary }]);

    try {
      const response = await fetch('/api/trip-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.error === 'string' ? result.error : 'Your trip could not be planned right now.');
      }
      const nextRecommendations = {
        tripDetails: result.tripDetails,
        recommendedStates: result.recommendedStates,
      } as TripRecommendations;
      setRecommendations(nextRecommendations);
      setMessages((current) => [...current, {
        id: Date.now() + 1,
        sender: 'ai',
        text: result.messageText,
        widget: result.uiWidget,
      }]);
      setStatePlaces({});
      setSelectedStateName(null);
      setFocusedStateName(null);
      setFocusedCity(null);
      setSelectedCity(null);
      setCityPlaces({});
      setAttractionPlaces({});
    } catch {
      setError('We couldn’t reach your travel planner just now. Your trip details are saved here. Try again in a moment.');
      setMessages((current) => [...current, {
        id: Date.now() + 1,
        sender: 'ai',
        text: 'I couldn’t generate those recommendations right now. Your trip context is saved; please retry.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetPlan = () => {
    setRecommendations(null);
    setMessages(initialConversation);
    setStatePlaces({});
    setSelectedStateName(null);
    setFocusedStateName(null);
    setSelectedCity(null);
    setFocusedCity(null);
    setError('');
    setStep(0);
  };

  return (
    <main className="trip-app-shell">
      <div className="trip-noise" aria-hidden="true" />
      <div className="trip-app-content">
        <header className="site-header">
          <a className="brand-lockup" href="#top" aria-label="Wayfarer home">
            <span className="brand-symbol"><Compass size={19} strokeWidth={1.8} /></span>
            <span>WAYFARER<span className="brand-period">.</span></span>
          </a>
          <div className="header-note"><span className="live-dot" /> PERSONAL TRAVEL STUDIO</div>
        </header>

        {!recommendations ? (
          <section id="top" className="planner-layout">
            <div className="planner-intro">
              <motion.p className="eyebrow" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                THE WORLD, MORE PERSONAL
              </motion.p>
              <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                Make room for<br /><em>somewhere new.</em>
              </motion.h1>
              <motion.p className="intro-copy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }}>
                A trip shaped around your kind of curious.
              </motion.p>
            </div>

            <div className="wizard-frame">
              <div className="wizard-progress" aria-label={`Step ${step + 1} of 3`}>
                {progressSteps.map((label, index) => (
                  <div className={`progress-step ${index <= step ? 'progress-step-active' : ''}`} key={label}>
                    <span className="progress-number">{index < step ? <Check size={13} /> : `0${index + 1}`}</span>
                    <span>{label}</span>
                  </div>
                ))}
                <div className="progress-track"><span style={{ width: `${((step + 1) / progressSteps.length) * 100}%` }} /></div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={step} className="wizard-step" initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
                  {step === 0 && (
                    <div>
                      <p className="step-kicker">FIRST, THE BIG PICTURE</p>
                      <h2>Where to?</h2>
                      <p className="step-copy">Choose a country. We’ll find the regions and cities worth lingering in.</p>
                      <label className="field-label" htmlFor="country">DESTINATION COUNTRY</label>
                      <div className="country-input-wrap">
                        <MapPinned size={19} />
                        <input id="country" autoComplete="country-name" value={country} onChange={(event) => setCountry(event.target.value)} onKeyDown={(event) => {
                          if (event.key === 'Enter' && country.trim()) {
                            event.preventDefault();
                            setStep(1);
                          }
                        }} placeholder="e.g. Italy, Japan, India" />
                      </div>
                      <button type="button" className="primary-action" disabled={country.trim().length < 2} onClick={() => setStep(1)}>
                        Shape the trip <ArrowRight size={17} />
                      </button>
                    </div>
                  )}

                  {step === 1 && (
                    <div>
                      <p className="step-kicker">THE FEEL OF IT</p>
                      <h2>What draws you in?</h2>
                      <p className="step-copy">Pick a few sparks. Skip this step if you’d rather be surprised.</p>
                      <div className="vibe-grid">
                        {TRIP_VIBES.map((vibe) => {
                          const selected = vibes.includes(vibe.value);
                          return (
                            <button key={vibe.value} type="button" aria-pressed={selected} onClick={() => toggleVibe(vibe.value)} className={`vibe-option vibe-${vibe.color} ${selected ? 'vibe-selected' : ''}`}>
                              <span className="vibe-icon">{vibe.icon}</span>
                              <span>{vibe.label}</span>
                              {selected && <Check className="vibe-check" size={14} />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="dietary-section">
                        <div className="subsection-heading"><Leaf size={15} /><span>Anything we should know about food?</span><span className="optional-label">OPTIONAL</span></div>
                        <div className="dietary-options">
                          {DIETARY_OPTIONS.map((option) => {
                            const selected = dietary.includes(option.value);
                            return (
                              <button type="button" aria-pressed={selected} className={`dietary-option ${selected ? 'dietary-selected' : ''}`} key={option.value} onClick={() => toggleDiet(option.value)}>
                                <span>{option.icon}</span>{option.label}{selected && <Check size={13} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="wizard-actions">
                        <button type="button" className="back-action" onClick={() => setStep(0)}><ArrowLeft size={16} /> Back</button>
                        <button type="button" className="primary-action" onClick={() => setStep(2)}>
                          {vibes.length || dietary.length ? 'Add trip details' : 'Skip for now'} <ArrowRight size={17} />
                        </button>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div>
                      <p className="step-kicker">MAKE IT YOURS</p>
                      <h2>Set the rhythm.</h2>
                      <p className="step-copy">A few details help us get the shape of your days right.</p>

                      <fieldset className="form-fieldset">
                        <legend className="field-label">WHAT ARE YOU CELEBRATING?</legend>
                        <div className="occasion-grid">
                          {OCCASION_OPTIONS.map((option) => (
                            <button key={option.value} type="button" aria-pressed={occasion === option.value} className={`occasion-option ${occasion === option.value ? 'option-selected' : ''}`} onClick={() => setOccasion(option.value)}>
                              <span>{option.icon}</span>{option.label}
                            </button>
                          ))}
                        </div>
                      </fieldset>

                      <fieldset className="form-fieldset pace-fieldset">
                        <legend className="field-label">YOUR PACE</legend>
                        <div className="pace-grid">
                          {PACE_OPTIONS.map((option) => (
                            <button key={option.value} type="button" aria-pressed={pace === option.value} className={`pace-option ${pace === option.value ? 'option-selected' : ''}`} onClick={() => setPace(option.value)}>
                              <span className="pace-icon">{option.icon}</span><span className="pace-title">{option.label}</span><span className="pace-description">{option.description}</span>
                            </button>
                          ))}
                        </div>
                      </fieldset>

                      <fieldset className="form-fieldset date-fieldset">
                        <legend className="field-label"><CalendarDays size={14} /> WHEN ARE YOU GOING?</legend>
                        <div className="date-grid">
                          <label className="date-input"><span>FROM</span><input type="date" min={todayAsInputValue()} value={startDate} onChange={(event) => {
                            setStartDate(event.target.value);
                            if (endDate && event.target.value && endDate < event.target.value) setEndDate('');
                          }} /></label>
                          <label className="date-input"><span>TO</span><input type="date" min={startDate || todayAsInputValue()} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
                        </div>
                        <p className="duration-readout">{duration ? <><strong>{duration.days} Days</strong><span>/</span><strong>{duration.nights} Nights</strong></> : tripContext.tripDurationDays ? <><strong>{tripContext.tripDurationDays} Days</strong><span>·</span><strong>{tripContext.travelMonth ?? 'dates needed'}</strong></> : 'Choose your dates to see trip length'}</p>
                      </fieldset>

                      {error && <p className="form-error" role="alert">{error}</p>}
                      <div className="wizard-actions">
                        <button type="button" className="back-action" onClick={() => setStep(1)} disabled={isLoading}><ArrowLeft size={16} /> Back</button>
                        <button type="button" className="primary-action" disabled={!occasion || !pace || !duration || isLoading} onClick={submitPlan}>
                          {isLoading ? <><span className="button-spinner" /> Finding your places</> : <>Find my regions <Sparkles size={16} /> </>}
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <aside className="trip-sidebar" aria-label="Trip details summary">
              <div className="sidebar-topline"><Plane size={15} /><span>YOUR TRIP, TAKING SHAPE</span></div>
              <div className="sidebar-destination">
                <span>GOING TO</span>
                <strong>{country || 'Somewhere wonderful'}</strong>
              </div>
              <div className="sidebar-divider" />
              <div className="sidebar-detail"><span>TRIP FEEL</span><p>{vibes.length ? vibes.map((value) => TRIP_VIBES.find((vibe) => vibe.value === value)?.label).join(' · ') : 'Open to discovery'}</p></div>
              <div className="sidebar-detail"><span>FOOD</span><p>{dietary.length ? dietary.join(', ') : 'No restrictions noted'}</p></div>
              <div className="sidebar-detail"><span>DATES</span><p>{duration ? `${duration.days} days / ${duration.nights} nights` : tripContext.tripDurationDays ? `${tripContext.tripDurationDays} days${tripContext.travelMonth ? ` in ${tripContext.travelMonth}` : ''} · choose exact dates` : 'Your dates will go here'}</p></div>
              <div className="sidebar-stamp"><Utensils size={16} /><span>Made for your<br />kind of curious.</span></div>
            </aside>
          </section>
        ) : (
          <section className="results-view">
            <div className="results-heading">
              <div>
                <p className="eyebrow"><Sparkles size={14} /> {selectedState ? 'A CLOSER LOOK' : 'YOUR FIRST DRAFT'}</p>
                <h1>{selectedState ? <>Go deeper in <em>{selectedState.stateName}.</em></> : <>A little more <em>{recommendations.tripDetails.country}.</em></>}</h1>
                <p className="results-subtitle">{recommendations.tripDetails.days} days / {recommendations.tripDetails.nights} nights <span>·</span> {recommendations.tripDetails.pace.replaceAll('_', ' ')} pace <span>·</span> {recommendations.tripDetails.occasion.replaceAll('_', ' ')}</p>
              </div>
              <button type="button" className="edit-plan-button" onClick={() => {
                if (selectedState) {
                  setSelectedStateName(null);
                  setSelectedCity(null);
                  setFocusedCity(null);
                  setAttractionPlaces({});
                } else {
                  resetPlan();
                }
              }}><ArrowLeft size={15} /> {selectedState ? 'All states' : 'Edit trip'}</button>
            </div>

            <div className="results-layout">
              <div className="city-results-column">
                {selectedState ? (
                  <>
                    <div className="results-label"><span>01</span> CITIES IN {selectedState.stateName.toUpperCase()} <span className="results-count">{selectedState.cities.length} CITIES</span></div>
                    <div className="city-grid">
                      {selectedState.cities.map((city, index) => (
                        <CityCard key={`${city.cityName}-${index}`} city={city} country={recommendations.tripDetails.country} index={index} place={cityPlaces[city.cityName]} active={focusedCityData?.cityName === city.cityName} onHover={() => setFocusedCity(city.cityName)} onOpen={() => setSelectedCity(city.cityName)} />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="results-label"><span>01</span> STATES THAT FIT YOUR TRIP <span className="results-count">{recommendations.recommendedStates.length} REGIONS</span></div>
                    <div className="state-grid">
                      {recommendations.recommendedStates.map((state, index) => (
                        <StateCard key={`${state.stateName}-${index}`} state={state} country={recommendations.tripDetails.country} index={index} place={statePlaces[state.stateName]} active={focusedStateName === state.stateName} onHover={() => setFocusedStateName(state.stateName)} onOpen={() => {
                          setSelectedStateName(state.stateName);
                          setSelectedCity(null);
                          setFocusedCity(null);
                        }} />
                      ))}
                    </div>
                  </>
                )}
              </div>
              <aside className="map-column">
                <div className="results-label"><span>02</span> {selectedState ? 'PLACES AROUND THIS STATE' : 'THE LAY OF THE LAND'}</div>
                <TripMap
                  cities={mapCities}
                  focusedCity={focusedCityData}
                  detailCity={selectedCityData}
                  onCitySelect={(city) => setSelectedCity(city.cityName)}
                  onCityPlaces={setCityPlaces}
                  onAttractionPlaces={setAttractionPlaces}
                />
                <div className="map-selection-note"><span className="selection-pulse" /> Hover a city to find it on the map</div>
              </aside>
            </div>

            <div className="results-footer">
              <div><span className="footer-mark">W.</span><p>Built around {vibes.length ? vibes.map((value) => TRIP_VIBES.find((vibe) => vibe.value === value)?.label.toLowerCase()).join(' and ') : 'your next adventure'}.</p></div>
              <button type="button" className="text-action" onClick={resetPlan}>Start another trip <ArrowRight size={15} /></button>
            </div>
            <CityDetailDialog city={selectedCityData} cityPlace={selectedCityData ? cityPlaces[selectedCityData.cityName] : undefined} attractionPlaces={attractionPlaces} onClose={() => setSelectedCity(null)} />
          </section>
        )}
        <section className="conversation-panel" aria-label="Trip conversation">
          <div className="conversation-heading"><span>TRIP NOTES</span><span>{messages.length} messages</span></div>
          <div className="conversation-messages" aria-live="polite">
            {messages.map((message) => (
              <article className={`conversation-message conversation-${message.sender}`} key={message.id}>
                <span className="conversation-sender">{message.sender === 'ai' ? 'WAYFARER' : 'YOU'}</span>
                <p>{message.text}</p>
                {message.widget?.type === 'STATE_CAROUSEL' && (
                  <div className="conversation-widget" aria-label="Recommended states">
                    {message.widget.states.map((state) => (
                      <button type="button" key={state.stateName} onClick={() => {
                        setSelectedStateName(state.stateName);
                        setSelectedCity(null);
                      }}>{state.stateName} <ArrowRight size={13} /></button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
          <form className="conversation-composer" onSubmit={handleFreeTextSubmit}>
            <input
              aria-label="Add a trip detail"
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="Add a detail, like “Rajasthan for 5 days in December”"
              disabled={isChatSending || isLoading}
            />
            <button type="submit" disabled={!chatInput.trim() || isChatSending || isLoading} aria-label="Send trip detail">
              {isChatSending ? <span className="button-spinner" /> : <ArrowRight size={17} />}
            </button>
          </form>
        </section>
        <footer className="site-footer"><span>WAYFARER · TRAVEL, WITH INTENTION</span><span>YOUR DETAILS STAY YOURS</span></footer>
      </div>
    </main>
  );
}