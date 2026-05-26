import { useState } from 'react';
import { useGame } from '../context/GameContext';
import { 
  Database, 
  Cpu, 
  Sliders, 
  PlusCircle, 
  Save
} from 'lucide-react';

export default function ManagementView() {
  const {
    money, setMoney,
    heat, setHeat,
    turns, setTurns,
    addLog,
    useActorEngine, setUseActorEngine,
    propertySpecsCatalog, updatePropertySpecification
  } = useGame();

  // Selected spec for editing
  const [selectedSpecId, setSelectedSpecId] = useState('LAUNDROMAT');

  // Edit Spec State
  const selectedSpec = propertySpecsCatalog[selectedSpecId] || {
    id: '', name: '', cost: 0, passiveIncome: 0, heatGeneration: 0, baseDefense: 0, icon: 'Wash', juiceGeneration: 0, maxAccumulatedCash: 2500
  };

  // Create Spec State
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newCost, setNewCost] = useState(5000);
  const [newIncome, setNewIncome] = useState(150);
  const [newHeat, setNewHeat] = useState(1);
  const [newDefense, setNewDefense] = useState(10);
  const [newIcon, setNewIcon] = useState('Truck');
  const [newJuice, setNewJuice] = useState(0);
  const [newMaxCash, setNewMaxCash] = useState(3000);

  // Custom log state
  const [customLogText, setCustomLogText] = useState('');

  // Manual Adjuster State
  const [manualMoney, setManualMoney] = useState('');
  const [manualTurns, setManualTurns] = useState('');
  const [manualHeat, setManualHeat] = useState('');

  // Actions
  const handleSaveEdit = async (updated) => {
    try {
      await updatePropertySpecification(updated);
      addLog(`SYSTEM ADMIN: Successfully updated Property Spec "${updated.id}" variables.`);
    } catch (err) {
      console.error(err);
      addLog(`SYSTEM ADMIN ERROR: Failed to update property spec.`);
    }
  };

  const handleCreateSpec = async (e) => {
    e.preventDefault();
    if (!newId) {
      alert("Specification ID is required (e.g., 'ICECREAMTRUCK')");
      return;
    }
    const cleanId = newId.trim().toUpperCase();
    try {
      const created = {
        id: cleanId,
        name: newName,
        cost: Number(newCost),
        passiveIncome: Number(newIncome),
        heatGeneration: Number(newHeat),
        baseDefense: Number(newDefense),
        icon: newIcon,
        juiceGeneration: Number(newJuice),
        maxAccumulatedCash: Number(newMaxCash)
      };
      await updatePropertySpecification(created);
      addLog(`SYSTEM ADMIN: Established brand-new Property Spec catalog entry: "${cleanId}".`);
      // Reset form
      setNewId('');
      setNewName('');
      setNewCost(5000);
      setNewIncome(150);
      setNewHeat(1);
      setNewDefense(10);
      setNewIcon('Truck');
      setNewJuice(0);
      setNewMaxCash(3000);
      // Select new spec
      setSelectedSpecId(cleanId);
    } catch (err) {
      console.error(err);
      addLog(`SYSTEM ADMIN ERROR: Failed to save custom property spec.`);
    }
  };

  return (
    <div style={{ padding: '0 20px 20px 20px', maxWidth: '1400px', margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '24px' }}>
      
      {/* LEFT COLUMN: SYSTEM CHASSIS & STAT MANIPULATORS */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Panel 1: Actor Engine Toggle & Diagnostics */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 900, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Cpu size={22} className="text-glow-blue" style={{ color: 'var(--accent-blue)' }} />
            <span>CORE ENGINE COUPLING CHASSIS</span>
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Inspect microservice actors and toggle client/server-side state propagation.
          </p>

          <div style={{ background: 'rgba(0,0,0,0.2)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-glass)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="flex-row-center">
              <div>
                <span style={{ fontSize: '0.85rem', fontWeight: 800 }}>MAPPED STATE MACHINE PROPELLERS</span>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  If active, state synchronizes through modern reactive PlayerActor dispatches.
                </div>
              </div>
              
              <button
                onClick={() => setUseActorEngine(!useActorEngine)}
                className={`premium-toggle-pill ${useActorEngine ? 'pulse-green' : 'pulse-pink'}`}
                style={{
                  background: useActorEngine ? 'var(--accent-green-glow)' : 'var(--accent-pink-glow)',
                  borderColor: useActorEngine ? 'var(--accent-green)' : 'var(--accent-pink)',
                  color: useActorEngine ? 'var(--accent-green)' : 'var(--accent-pink)'
                }}
              >
                <span>{useActorEngine ? 'ACTOR ENGINE: ACTIVE' : 'LEGACY TRANSACTIONS'}</span>
              </button>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>COUPLING SYSTEM STATUS</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', color: useActorEngine ? 'var(--accent-green)' : 'var(--accent-pink)' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: useActorEngine ? 'var(--accent-green)' : 'var(--accent-pink)' }} className={useActorEngine ? 'pulse-green' : 'pulse-pink'} />
                  <span>{useActorEngine ? 'Wired Subscription' : 'In-memory Dual-write Fallback'}</span>
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>FIFO PIPELINE LATENCY</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-blue)' }}>
                  {useActorEngine ? 'Synced (<2ms)' : '0ms (Synchronous Local)'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Live Sandbox Ledger Manipulations */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 900, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sliders size={22} className="text-glow-gold" style={{ color: 'var(--accent-gold)' }} />
            <span>LIVE LEDGER OVERRIDES (SANDBOX)</span>
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Override persistent ledger states instantly. Use with care!
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            
            {/* Cash Multiplier */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px' }}>
                <span>OVERRIDE LIQUID BALANCE</span>
                <span className="text-glow-green" style={{ color: 'var(--accent-green)' }}>Current: ${money.toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="number"
                  placeholder="New money value..."
                  value={manualMoney}
                  onChange={(e) => setManualMoney(e.target.value)}
                  style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '8px 12px', borderRadius: '8px', color: '#fff', fontSize: '0.8rem', outline: 'none' }}
                />
                <button 
                  onClick={() => {
                    if (manualMoney !== '') {
                      setMoney(Number(manualMoney));
                      addLog(`SYSTEM ADMIN: Manually override liquidity register to $${Number(manualMoney).toLocaleString()}`);
                      setManualMoney('');
                    }
                  }}
                  className="btn-primary" 
                  style={{ padding: '8px 16px', fontSize: '0.75rem', borderRadius: '8px' }}
                >
                  SET
                </button>
              </div>
              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <button onClick={() => { setMoney(m => m + 10000); addLog('SYSTEM ADMIN: Deployed emergency grants of +$10,000'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1 }}>+$10k</button>
                <button onClick={() => { setMoney(m => m + 100000); addLog('SYSTEM ADMIN: Deployed corporate grants of +$100,000'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1 }}>+$100k</button>
                <button onClick={() => { setMoney(0); addLog('SYSTEM ADMIN: Bankrupt sequence deployed.'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1, color: 'var(--accent-red)' }}>Set $0</button>
              </div>
            </div>

            {/* Heat Adjuster */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px' }}>
                <span>OVERRIDE POLICE HEAT RATING</span>
                <span className="text-glow-red" style={{ color: 'var(--accent-red)' }}>Current: {heat}%</span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="number"
                  placeholder="New heat % (0-100)..."
                  value={manualHeat}
                  onChange={(e) => setManualHeat(e.target.value)}
                  style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '8px 12px', borderRadius: '8px', color: '#fff', fontSize: '0.8rem', outline: 'none' }}
                />
                <button 
                  onClick={() => {
                    if (manualHeat !== '') {
                      const h = Math.max(0, Math.min(100, Number(manualHeat)));
                      setHeat(h);
                      addLog(`SYSTEM ADMIN: Manually adjusted precinct alert indexes to ${h}%`);
                      setManualHeat('');
                    }
                  }}
                  className="btn-primary" 
                  style={{ padding: '8px 16px', fontSize: '0.75rem', borderRadius: '8px' }}
                >
                  SET
                </button>
              </div>
              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <button onClick={() => { setHeat(0); addLog('SYSTEM ADMIN: Heat signature purged to zero.'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1, color: 'var(--accent-green)' }}>Cooldown (0%)</button>
                <button onClick={() => { setHeat(100); addLog('SYSTEM ADMIN: Maximum SWAT alarm index activated!'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1, color: 'var(--accent-red)' }}>Max Heat (100%)</button>
              </div>
            </div>

            {/* Turns Multiplier */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px' }}>
                <span>OVERRIDE ENERGY TURNS</span>
                <span className="text-glow-blue" style={{ color: 'var(--accent-blue)' }}>Current: {turns}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="number"
                  placeholder="New turns pool count..."
                  value={manualTurns}
                  onChange={(e) => setManualTurns(e.target.value)}
                  style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '8px 12px', borderRadius: '8px', color: '#fff', fontSize: '0.8rem', outline: 'none' }}
                />
                <button 
                  onClick={() => {
                    if (manualTurns !== '') {
                      setTurns(Number(manualTurns));
                      addLog(`SYSTEM ADMIN: Manually assigned turns count to ${Number(manualTurns)}`);
                      setManualTurns('');
                    }
                  }}
                  className="btn-primary" 
                  style={{ padding: '8px 16px', fontSize: '0.75rem', borderRadius: '8px' }}
                >
                  SET
                </button>
              </div>
              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <button onClick={() => { setTurns(t => t + 50); addLog('SYSTEM ADMIN: Replenished +50 energy cycles.'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1 }}>+50 Turns</button>
                <button onClick={() => { setTurns(100); addLog('SYSTEM ADMIN: Re-pegged turns ledger to cap limit of 100.'); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px', flex: 1 }}>Full (100)</button>
              </div>
            </div>

            {/* Custom Log Injector */}
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '6px' }}>INJECT ALERT DECK MSG</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text"
                  placeholder="Type alert log message..."
                  value={customLogText}
                  onChange={(e) => setCustomLogText(e.target.value)}
                  style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '8px 12px', borderRadius: '8px', color: '#fff', fontSize: '0.8rem', outline: 'none' }}
                />
                <button 
                  onClick={() => {
                    if (customLogText.trim() !== '') {
                      addLog(`ALERT BROADCAST: ${customLogText}`);
                      setCustomLogText('');
                    }
                  }}
                  className="btn-primary" 
                  style={{ padding: '8px 16px', fontSize: '0.75rem', borderRadius: '8px', background: 'linear-gradient(135deg, var(--accent-pink) 0%, #aa0044 100%)', boxShadow: 'var(--shadow-neon-pink)' }}
                >
                  BROADCAST
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* RIGHT COLUMN: DYNAMIC PROPERTY SPECIFICATIONS ADMINISTRATION */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Specs Catalog Management Table */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 900, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Database size={22} className="text-glow-green" style={{ color: 'var(--accent-green)' }} />
            <span>DYNAMIC SPECIFICATIONS LEDGER</span>
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Database catalog holding blue formulas of legal & chemical fronts. Mutating updates database and syncs client templates immediately.
          </p>

          {/* Table list */}
          <div style={{ overflowX: 'auto', marginBottom: '20px', border: '1px solid var(--border-glass)', borderRadius: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.75rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-glass)' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>SPEC ID</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>NAME</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>COST</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>YIELD</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>DEFENSE</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>JUICE</th>
                  <th style={{ padding: '12px 16px', fontWeight: 800, color: 'var(--text-secondary)' }}>EDIT</th>
                </tr>
              </thead>
              <tbody>
                {Object.keys(propertySpecsCatalog).map(key => {
                  const spec = propertySpecsCatalog[key];
                  const isSelected = selectedSpecId === key;
                  return (
                    <tr 
                      key={key} 
                      style={{ 
                        borderBottom: '1px solid rgba(255,255,255,0.03)', 
                        background: isSelected ? 'rgba(0, 243, 255, 0.05)' : 'transparent',
                        transition: 'var(--transition-fast)'
                      }}
                    >
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: isSelected ? 'var(--accent-blue)' : 'var(--text-primary)' }}>{key}</td>
                      <td style={{ padding: '12px 16px' }}>{spec.name}</td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--accent-gold)' }}>${spec.cost.toLocaleString()}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--accent-green)' }}>+${spec.passiveIncome}/T</td>
                      <td style={{ padding: '12px 16px' }}>Rating {spec.baseDefense}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--accent-pink)', fontWeight: 600 }}>+{spec.juiceGeneration ?? 0}/T</td>
                      <td style={{ padding: '12px 16px' }}>
                        <button 
                          onClick={() => setSelectedSpecId(key)} 
                          className="btn-secondary" 
                          style={{ padding: '4px 8px', fontSize: '0.65rem', borderRadius: '4px' }}
                        >
                          SELECT
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* TWO DECK FORMS: EDIT OR CREATE */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
            
            {/* FORM A: EDIT SELECTED SPEC */}
            <EditSpecForm 
              key={selectedSpecId}
              selectedSpecId={selectedSpecId}
              selectedSpec={selectedSpec}
              onSave={handleSaveEdit}
            />

            {/* FORM B: CREATE A NEW PROPERTY SPEC */}
            <div style={{ border: '1px dashed rgba(255, 215, 0, 0.2)', padding: '16px', borderRadius: '12px', background: 'rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <PlusCircle size={16} className="text-glow-gold" style={{ color: 'var(--accent-gold)' }} />
                <h3 style={{ fontSize: '0.85rem', fontWeight: 800 }}>ESTABLISH NEW VENTURE CATALOG ENTRY</h3>
              </div>

              <form onSubmit={handleCreateSpec} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.75rem' }}>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>UNIQUE SPEC ID</label>
                  <input type="text" placeholder="e.g. ICECREAMTRUCK" value={newId} onChange={(e) => setNewId(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} required />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>DISPLAY NAME</label>
                  <input type="text" placeholder="e.g. Ice Cream Truck Front" value={newName} onChange={(e) => setNewName(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} required />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>ESTABLISH COST ($)</label>
                  <input type="number" value={newCost} onChange={(e) => setNewCost(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>PASSIVE INCOME ($ / Turn)</label>
                  <input type="number" value={newIncome} onChange={(e) => setNewIncome(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>HEAT GENERATED (/ Turn)</label>
                  <input type="number" value={newHeat} onChange={(e) => setNewHeat(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>BASE DEFENSE RATING</label>
                  <input type="number" value={newDefense} onChange={(e) => setNewDefense(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>JUICE GENERATION (/ Turn)</label>
                  <input type="number" value={newJuice} onChange={(e) => setNewJuice(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MAX ACCUMULATED CASH ($)</label>
                  <input type="number" value={newMaxCash} onChange={(e) => setNewMaxCash(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>LUCIDE ICON CLASS</label>
                  <select value={newIcon} onChange={(e) => setNewIcon(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }}>
                    <option value="Wash">Wash (Laundromat)</option>
                    <option value="Flask">Flask (Drug Lab)</option>
                    <option value="Shield">Shield (Safehouse HQ)</option>
                    <option value="Truck">Truck (Transport Front)</option>
                    <option value="Cpu">Cpu (Cyber Node)</option>
                  </select>
                </div>

                <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                  <button 
                    type="submit" 
                    className="btn-primary" 
                    style={{ 
                      width: '100%', 
                      padding: '10px', 
                      fontSize: '0.75rem', 
                      borderRadius: '8px',
                      background: 'linear-gradient(135deg, var(--accent-gold) 0%, #aa8800 100%)',
                      boxShadow: 'var(--shadow-neon-gold)'
                    }}
                  >
                    ESTABLISH & SAVE FORMULA SPEC
                  </button>
                </div>
              </form>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}

function EditSpecForm({ selectedSpecId, selectedSpec, onSave }) {
  const [editName, setEditName] = useState(selectedSpec.name);
  const [editCost, setEditCost] = useState(selectedSpec.cost);
  const [editIncome, setEditIncome] = useState(selectedSpec.passiveIncome);
  const [editHeat, setEditHeat] = useState(selectedSpec.heatGeneration);
  const [editDefense, setEditDefense] = useState(selectedSpec.baseDefense);
  const [editIcon, setEditIcon] = useState(selectedSpec.icon);
  const [editJuice, setEditJuice] = useState(selectedSpec.juiceGeneration ?? 0);
  const [editMaxCash, setEditMaxCash] = useState(selectedSpec.maxAccumulatedCash ?? 2500);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      id: selectedSpecId,
      name: editName,
      cost: Number(editCost),
      passiveIncome: Number(editIncome),
      heatGeneration: Number(editHeat),
      baseDefense: Number(editDefense),
      icon: editIcon,
      juiceGeneration: Number(editJuice),
      maxAccumulatedCash: Number(editMaxCash)
    });
  };

  return (
    <div style={{ border: '1px dashed rgba(0, 243, 255, 0.2)', padding: '16px', borderRadius: '12px', background: 'rgba(0,0,0,0.1)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <Save size={16} className="text-glow-blue" style={{ color: 'var(--accent-blue)' }} />
        <h3 style={{ fontSize: '0.85rem', fontWeight: 800 }}>MUTATE PROPERTY FORMULA: {selectedSpecId}</h3>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '0.75rem' }}>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>DISPLAY NAME</label>
          <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>ESTABLISH COST ($)</label>
          <input type="number" value={editCost} onChange={(e) => setEditCost(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>PASSIVE INCOME ($ / Turn)</label>
          <input type="number" value={editIncome} onChange={(e) => setEditIncome(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>HEAT GENERATED (/ Turn)</label>
          <input type="number" value={editHeat} onChange={(e) => setEditHeat(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>BASE DEFENSE RATING</label>
          <input type="number" value={editDefense} onChange={(e) => setEditDefense(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>JUICE GENERATION (/ Turn)</label>
          <input type="number" value={editJuice} onChange={(e) => setEditJuice(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MAX ACCUMULATED CASH ($)</label>
          <input type="number" value={editMaxCash} onChange={(e) => setEditMaxCash(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }} />
        </div>
        <div>
          <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>LUCIDE ICON CLASS</label>
          <select value={editIcon} onChange={(e) => setEditIcon(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-glass)', padding: '6px 10px', borderRadius: '6px', color: '#fff', fontSize: '0.75rem' }}>
            <option value="Wash">Wash (Laundromat)</option>
            <option value="Flask">Flask (Drug Lab)</option>
            <option value="Shield">Shield (Safehouse HQ)</option>
            <option value="Truck">Truck (Transport Front)</option>
            <option value="Cpu">Cpu (Cyber Node)</option>
          </select>
        </div>

        <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
          <button 
            type="submit" 
            className="btn-primary" 
            style={{ 
              width: '100%', 
              padding: '10px', 
              fontSize: '0.75rem', 
              borderRadius: '8px',
              background: 'linear-gradient(135deg, var(--accent-blue) 0%, #0055cc 100%)',
              boxShadow: 'var(--shadow-neon-blue)'
            }}
          >
            DEPLOY OVERWRITE CHANGES
          </button>
        </div>
      </form>
    </div>
  );
}
