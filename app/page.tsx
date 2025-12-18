'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FaGithub, FaSpinner, FaCheckCircle, FaExclamationCircle } from 'react-icons/fa'
import { BsLightningChargeFill } from 'react-icons/bs'

// Agent ID from orchestrator
const AGENT_ID = '6943fbc0fb9128aba0f996af'

// Type definitions based on schema
interface Agent {
  name: string
  function: string
}

interface Architecture {
  agents: Agent[]
  knowledge_bases: number
  tools: number
  estimated_monthly_sessions: number
  estimated_input_tokens_per_session: number
  estimated_output_tokens_per_session: number
}

interface CostBreakdown {
  agent_creation_cost: number
  kb_creation_cost: number
  tool_creation_cost: number
  session_costs: number
  retrieval_costs: number
  token_costs: number
  total_monthly_cost: number
}

interface CalculationResult {
  problem_statement: string
  usage_tier: string
  sessions_per_month: number
  model_tier: string
  architecture: Architecture
  cost_breakdown: CostBreakdown
}

interface CostBreakdownItem {
  component: string
  quantity: number
  unit_price: string
  subtotal: string
}

interface CostCalculatorResponse {
  component_costs: {
    agents: { count: number; unit_cost: string; monthly_cost: number }
    knowledge_bases: { count: number; unit_cost: string; monthly_cost: number }
    tools: { count: number; unit_cost: string; monthly_cost: number }
    sessions: { count: number; unit_cost: string; monthly_cost: number }
    retrievals: { count: number; unit_cost: string; monthly_cost: number }
    tokens: {
      input_tokens: { monthly_total: number; rate: string; cost: number }
      output_tokens: { monthly_total: number; rate: string; cost: number }
    }
  }
  total_monthly_cost: number
  currency: string
  cost_breakdown_table: CostBreakdownItem[]
}

export default function HomePage() {
  const [problemStatement, setProblemStatement] = useState(
    'I need a customer support chatbot that answers from our company documentation and creates support tickets in Jira.'
  )
  const [usageTier, setUsageTier] = useState('medium')
  const [modelTier, setModelTier] = useState('gpt-5-mini')
  const [sessions, setSessions] = useState('1000')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [costDetails, setCostDetails] = useState<CostCalculatorResponse | null>(null)
  const [expandedAgent, setExpandedAgent] = useState<number | null>(null)

  const sessionCounts: Record<string, number> = {
    light: 500,
    medium: 1000,
    heavy: 5000,
  }

  const modelPricing: Record<string, { input: string; output: string }> = {
    'gpt-5': { input: '$0.02 per 1M', output: '$0.08 per 1M' },
    'gpt-5-mini': { input: '$0.01 per 1M', output: '$0.05 per 1M' },
    'gpt-5-nano': { input: '$0.001 per 1M', output: '$0.005 per 1M' },
  }

  const isValidProblemStatement = problemStatement.trim().length >= 20

  const handleCalculate = async () => {
    if (!isValidProblemStatement) {
      setError('Problem statement must be at least 20 characters.')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)
    setCostDetails(null)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: AGENT_ID,
          message: `Calculate credits for: ${problemStatement}. Usage tier: ${usageTier}. Sessions: ${sessions}. Model: ${modelTier}`,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        setError(data.error || 'Failed to calculate credits. Please try again.')
        setLoading(false)
        return
      }

      // data.response is already parsed by /api/agent
      const agentResponse = data.response as CalculationResult

      setResult(agentResponse)

      // Try to extract cost breakdown from response if available
      if (agentResponse.cost_breakdown) {
        // Format cost breakdown for display
        setCostDetails({
          component_costs: {
            agents: {
              count: agentResponse.architecture.agents.length,
              unit_cost: '$0.05 per agent',
              monthly_cost: agentResponse.cost_breakdown.agent_creation_cost,
            },
            knowledge_bases: {
              count: agentResponse.architecture.knowledge_bases,
              unit_cost: '$1.00 per KB',
              monthly_cost: agentResponse.cost_breakdown.kb_creation_cost,
            },
            tools: {
              count: agentResponse.architecture.tools,
              unit_cost: '$0.10 per tool',
              monthly_cost: agentResponse.cost_breakdown.tool_creation_cost,
            },
            sessions: {
              count: agentResponse.sessions_per_month,
              unit_cost: '$0.05 per session',
              monthly_cost: agentResponse.cost_breakdown.session_costs,
            },
            retrievals: {
              count: agentResponse.sessions_per_month * 5,
              unit_cost: '$1.00 per 1000',
              monthly_cost: agentResponse.cost_breakdown.retrieval_costs,
            },
            tokens: {
              input_tokens: {
                monthly_total: agentResponse.sessions_per_month * agentResponse.architecture.estimated_input_tokens_per_session,
                rate: modelPricing[modelTier].input,
                cost: 0,
              },
              output_tokens: {
                monthly_total: agentResponse.sessions_per_month * agentResponse.architecture.estimated_output_tokens_per_session,
                rate: modelPricing[modelTier].output,
                cost: 0,
              },
            },
          },
          total_monthly_cost: agentResponse.cost_breakdown.total_monthly_cost,
          currency: 'USD',
          cost_breakdown_table: [
            {
              component: 'Agent Creation',
              quantity: agentResponse.architecture.agents.length,
              unit_price: '$0.05',
              subtotal: `$${agentResponse.cost_breakdown.agent_creation_cost.toFixed(2)}`,
            },
            {
              component: 'KB Creation',
              quantity: agentResponse.architecture.knowledge_bases,
              unit_price: '$1.00',
              subtotal: `$${agentResponse.cost_breakdown.kb_creation_cost.toFixed(2)}`,
            },
            {
              component: 'Tool Creation',
              quantity: agentResponse.architecture.tools,
              unit_price: '$0.10',
              subtotal: `$${agentResponse.cost_breakdown.tool_creation_cost.toFixed(2)}`,
            },
            {
              component: 'Sessions',
              quantity: agentResponse.sessions_per_month,
              unit_price: '$0.05',
              subtotal: `$${agentResponse.cost_breakdown.session_costs.toFixed(2)}`,
            },
            {
              component: 'Retrievals',
              quantity: agentResponse.sessions_per_month * 5,
              unit_price: '$1.00 per 1000',
              subtotal: `$${agentResponse.cost_breakdown.retrieval_costs.toFixed(2)}`,
            },
            {
              component: 'Input Tokens',
              quantity: agentResponse.sessions_per_month * agentResponse.architecture.estimated_input_tokens_per_session,
              unit_price: modelPricing[modelTier].input,
              subtotal: `$${(agentResponse.cost_breakdown.token_costs * 0.4).toFixed(2)}`,
            },
            {
              component: 'Output Tokens',
              quantity: agentResponse.sessions_per_month * agentResponse.architecture.estimated_output_tokens_per_session,
              unit_price: modelPricing[modelTier].output,
              subtotal: `$${(agentResponse.cost_breakdown.token_costs * 0.6).toFixed(2)}`,
            },
          ],
        })
      }
    } catch (err) {
      setError('Network error. Please check your connection and try again.')
      console.error('Calculation error:', err)
    } finally {
      setLoading(false)
    }
  }

  const getTierLabel = (tier: string) => {
    return tier.charAt(0).toUpperCase() + tier.slice(1)
  }

  const getModelLabel = (model: string) => {
    const labels: Record<string, string> = {
      'gpt-5': 'GPT 5 - Most Capable',
      'gpt-5-mini': 'GPT 5 Mini - Balanced',
      'gpt-5-nano': 'GPT 5 Nano - Fast & Cost-Efficient',
    }
    return labels[model] || model
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1a1a] to-[#0f0f0f]" style={{ background: 'linear-gradient(135deg, #1a1a1a 0%, #0f0f0f 100%)' }}>
      {/* Header */}
      <div className="border-b border-[#3a3a3a] bg-[#1a1a1a]/95 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-[#3B82F6] to-[#1e40af] rounded-lg flex items-center justify-center">
                <BsLightningChargeFill className="text-white text-lg" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Lyzr Credit Calculator</h1>
                <p className="text-sm text-[#a0a0a0]">Estimate your AI architecture costs</p>
              </div>
            </div>
            <a href="https://lyzr.ai" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2a2a2a] border border-[#3a3a3a] hover:border-[#3B82F6] text-[#a0a0a0] hover:text-[#3B82F6] transition-colors">
              <FaGithub />
              <span>Visit Lyzr</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Section */}
          <div className="lg:col-span-1">
            <Card className="bg-[#2a2a2a] border-[#3a3a3a] sticky top-24">
              <CardHeader>
                <CardTitle className="text-white">Configure Your Setup</CardTitle>
                <CardDescription className="text-[#a0a0a0]">Define your AI architecture requirements</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Problem Statement */}
                <div className="space-y-2">
                  <Label className="text-white">Problem Statement</Label>
                  <Textarea
                    value={problemStatement}
                    onChange={(e) => {
                      setProblemStatement(e.target.value)
                      setError(null)
                    }}
                    placeholder="Describe what you want to build..."
                    className="bg-[#1a1a1a] border-[#3a3a3a] text-white placeholder-[#666] focus:border-[#3B82F6] focus:ring-[#3B82F6] min-h-24 resize-none"
                  />
                  <div className="text-xs text-[#a0a0a0]">
                    {problemStatement.length} characters
                    {problemStatement.trim().length < 20 && <span className="text-[#ef4444]"> (minimum 20 required)</span>}
                  </div>
                </div>

                {/* Usage Tier */}
                <div className="space-y-3">
                  <Label className="text-white">Usage Tier</Label>
                  <Select value={usageTier} onValueChange={setUsageTier}>
                    <SelectTrigger className="bg-[#1a1a1a] border-[#3a3a3a] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#2a2a2a] border-[#3a3a3a]">
                      <SelectItem value="light">Light (500 sessions/mo)</SelectItem>
                      <SelectItem value="medium">Medium (1,000 sessions/mo)</SelectItem>
                      <SelectItem value="heavy">Heavy (5,000 sessions/mo)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Sessions Override */}
                <div className="space-y-2">
                  <Label className="text-white">Monthly Sessions</Label>
                  <Input
                    type="number"
                    value={sessions}
                    onChange={(e) => setSessions(e.target.value)}
                    min="100"
                    max="100000"
                    className="bg-[#1a1a1a] border-[#3a3a3a] text-white focus:border-[#3B82F6] focus:ring-[#3B82F6]"
                  />
                </div>

                {/* Model Selection */}
                <div className="space-y-3">
                  <Label className="text-white">Model Selection</Label>
                  <RadioGroup value={modelTier} onValueChange={setModelTier}>
                    <div className="space-y-2">
                      {Object.entries(modelPricing).map(([key, pricing]) => (
                        <div key={key} className="flex items-start space-x-3 p-3 rounded-lg border border-[#3a3a3a] hover:border-[#3B82F6] transition-colors cursor-pointer">
                          <RadioGroupItem value={key} id={key} className="mt-1 border-[#3B82F6]" />
                          <label htmlFor={key} className="flex-1 cursor-pointer">
                            <div className="text-sm font-medium text-white">{getModelLabel(key)}</div>
                            <div className="text-xs text-[#a0a0a0] mt-1">
                              In: {pricing.input} | Out: {pricing.output}
                            </div>
                          </label>
                        </div>
                      ))}
                    </div>
                  </RadioGroup>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="p-3 rounded-lg bg-[#7f1d1d] border border-[#ef4444] flex gap-2">
                    <FaExclamationCircle className="text-[#ef4444] flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-[#fca5a5]">{error}</p>
                  </div>
                )}

                {/* Calculate Button */}
                <Button
                  onClick={handleCalculate}
                  disabled={loading || !isValidProblemStatement}
                  className="w-full bg-gradient-to-r from-[#3B82F6] to-[#1e40af] hover:from-[#2563eb] hover:to-[#1e3a8a] text-white font-semibold py-6 text-base"
                >
                  {loading ? (
                    <>
                      <FaSpinner className="animate-spin mr-2" />
                      Calculating...
                    </>
                  ) : (
                    <>
                      <BsLightningChargeFill className="mr-2" />
                      Calculate Credits
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Results Section */}
          <div className="lg:col-span-2 space-y-6">
            {result && (
              <>
                {/* Total Cost Badge */}
                <Card className="bg-gradient-to-r from-[#3B82F6]/20 to-[#1e40af]/20 border-[#3B82F6]/50">
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <p className="text-[#a0a0a0] text-sm mb-2">Estimated Monthly Cost</p>
                      <div className="flex items-baseline justify-center gap-2">
                        <span className="text-5xl font-bold text-[#3B82F6]">${result.cost_breakdown.total_monthly_cost.toFixed(2)}</span>
                        <span className="text-[#a0a0a0]">/month</span>
                      </div>
                      <p className="text-xs text-[#a0a0a0] mt-2">Based on {result.sessions_per_month} sessions/month with {result.model_tier}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Architecture & Cost Breakdown Tabs */}
                <Tabs defaultValue="architecture" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 bg-[#2a2a2a] border border-[#3a3a3a]">
                    <TabsTrigger value="architecture" className="data-[state=active]:bg-[#3B82F6] data-[state=active]:text-white text-[#a0a0a0]">
                      Architecture
                    </TabsTrigger>
                    <TabsTrigger value="costs" className="data-[state=active]:bg-[#3B82F6] data-[state=active]:text-white text-[#a0a0a0]">
                      Cost Breakdown
                    </TabsTrigger>
                  </TabsList>

                  {/* Architecture Tab */}
                  <TabsContent value="architecture" className="space-y-4">
                    <Card className="bg-[#2a2a2a] border-[#3a3a3a]">
                      <CardHeader>
                        <CardTitle className="text-white">Recommended Architecture</CardTitle>
                        <CardDescription className="text-[#a0a0a0]">Optimized for your use case</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        {/* Architecture Summary Stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                          <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0] mb-1">Agents</p>
                            <p className="text-2xl font-bold text-[#3B82F6]">{result.architecture.agents.length}</p>
                          </div>
                          <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0] mb-1">Knowledge Bases</p>
                            <p className="text-2xl font-bold text-[#3B82F6]">{result.architecture.knowledge_bases}</p>
                          </div>
                          <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0] mb-1">Tools</p>
                            <p className="text-2xl font-bold text-[#3B82F6]">{result.architecture.tools}</p>
                          </div>
                          <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0] mb-1">Sessions/mo</p>
                            <p className="text-2xl font-bold text-[#3B82F6]">{result.sessions_per_month.toLocaleString()}</p>
                          </div>
                        </div>

                        {/* Agent Details */}
                        <div className="space-y-3">
                          <h3 className="text-white font-semibold">Agents</h3>
                          <div className="space-y-2">
                            {result.architecture.agents.map((agent, idx) => (
                              <button
                                key={idx}
                                onClick={() => setExpandedAgent(expandedAgent === idx ? null : idx)}
                                className="w-full text-left p-4 rounded-lg bg-[#1a1a1a] border border-[#3a3a3a] hover:border-[#3B82F6] transition-colors"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <Badge className="bg-[#3B82F6] text-white">Agent {idx + 1}</Badge>
                                    <span className="text-white font-medium">{agent.name}</span>
                                  </div>
                                  <span className="text-[#a0a0a0]">{expandedAgent === idx ? '−' : '+'}</span>
                                </div>
                                {expandedAgent === idx && (
                                  <p className="text-sm text-[#a0a0a0] mt-2 leading-relaxed">{agent.function}</p>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Token Estimates */}
                        <div className="space-y-3">
                          <h3 className="text-white font-semibold">Token Estimates (Per Session)</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                              <p className="text-xs text-[#a0a0a0] mb-1">Input Tokens</p>
                              <p className="text-lg font-semibold text-[#3B82F6]">{result.architecture.estimated_input_tokens_per_session.toLocaleString()}</p>
                            </div>
                            <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#3a3a3a]">
                              <p className="text-xs text-[#a0a0a0] mb-1">Output Tokens</p>
                              <p className="text-lg font-semibold text-[#3B82F6]">{result.architecture.estimated_output_tokens_per_session.toLocaleString()}</p>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Cost Breakdown Tab */}
                  <TabsContent value="costs" className="space-y-4">
                    <Card className="bg-[#2a2a2a] border-[#3a3a3a]">
                      <CardHeader>
                        <CardTitle className="text-white">Detailed Cost Breakdown</CardTitle>
                        <CardDescription className="text-[#a0a0a0]">Monthly cost breakdown by component</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-[#3a3a3a]">
                                <th className="text-left py-3 px-2 text-[#a0a0a0] font-semibold">Component</th>
                                <th className="text-right py-3 px-2 text-[#a0a0a0] font-semibold">Quantity</th>
                                <th className="text-right py-3 px-2 text-[#a0a0a0] font-semibold">Unit Price</th>
                                <th className="text-right py-3 px-2 text-[#a0a0a0] font-semibold">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {costDetails?.cost_breakdown_table.map((item, idx) => (
                                <tr key={idx} className="border-b border-[#3a3a3a] hover:bg-[#1a1a1a] transition-colors">
                                  <td className="py-3 px-2 text-white">{item.component}</td>
                                  <td className="text-right py-3 px-2 text-[#a0a0a0]">{item.quantity.toLocaleString()}</td>
                                  <td className="text-right py-3 px-2 text-[#a0a0a0]">{item.unit_price}</td>
                                  <td className="text-right py-3 px-2 text-[#3B82F6] font-semibold">{item.subtotal}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Total Row */}
                        <div className="mt-6 pt-4 border-t border-[#3a3a3a] flex justify-between items-center">
                          <span className="text-white font-semibold text-lg">Total Monthly Cost</span>
                          <span className="text-3xl font-bold text-[#3B82F6]">${result.cost_breakdown.total_monthly_cost.toFixed(2)}</span>
                        </div>

                        {/* Cost Summary */}
                        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
                          <div className="bg-[#1a1a1a] rounded-lg p-3 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0]">Agent Costs</p>
                            <p className="text-lg font-semibold text-white">${result.cost_breakdown.agent_creation_cost.toFixed(2)}</p>
                          </div>
                          <div className="bg-[#1a1a1a] rounded-lg p-3 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0]">Session Costs</p>
                            <p className="text-lg font-semibold text-white">${result.cost_breakdown.session_costs.toFixed(2)}</p>
                          </div>
                          <div className="bg-[#1a1a1a] rounded-lg p-3 border border-[#3a3a3a]">
                            <p className="text-xs text-[#a0a0a0]">Token Costs</p>
                            <p className="text-lg font-semibold text-white">${result.cost_breakdown.token_costs.toFixed(2)}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>

                {/* Input Summary */}
                <Card className="bg-[#2a2a2a] border-[#3a3a3a]">
                  <CardHeader>
                    <CardTitle className="text-white text-sm">Configuration Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between text-[#a0a0a0]">
                      <span>Usage Tier:</span>
                      <span className="text-white font-medium">{getTierLabel(result.usage_tier)}</span>
                    </div>
                    <div className="flex justify-between text-[#a0a0a0]">
                      <span>Model:</span>
                      <span className="text-white font-medium">{result.model_tier}</span>
                    </div>
                    <div className="flex justify-between text-[#a0a0a0] pb-2 border-b border-[#3a3a3a]">
                      <span>Sessions/Month:</span>
                      <span className="text-white font-medium">{result.sessions_per_month.toLocaleString()}</span>
                    </div>
                    <div className="pt-2">
                      <p className="text-[#a0a0a0] leading-relaxed italic">&quot;{result.problem_statement}&quot;</p>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            {!result && !loading && (
              <Card className="bg-[#2a2a2a] border-[#3a3a3a] border-2 border-dashed">
                <CardContent className="pt-12 pb-12 text-center">
                  <FaCheckCircle className="w-16 h-16 text-[#3B82F6]/30 mx-auto mb-4" />
                  <p className="text-[#a0a0a0]">Configure your setup and click Calculate to see results</p>
                </CardContent>
              </Card>
            )}

            {loading && (
              <Card className="bg-[#2a2a2a] border-[#3a3a3a]">
                <CardContent className="pt-12 pb-12 text-center">
                  <div className="flex justify-center mb-4">
                    <FaSpinner className="w-12 h-12 text-[#3B82F6] animate-spin" />
                  </div>
                  <p className="text-[#a0a0a0]">Analyzing your requirements...</p>
                  <p className="text-xs text-[#666] mt-2">This may take a few moments</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-[#3a3a3a] bg-[#1a1a1a]/95 mt-12">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#a0a0a0]">
            <p>Built with Lyzr AI Platform</p>
            <div className="flex items-center gap-4">
              <a href="#" className="hover:text-[#3B82F6] transition-colors">
                Documentation
              </a>
              <a href="#" className="hover:text-[#3B82F6] transition-colors">
                Pricing
              </a>
              <a href="#" className="hover:text-[#3B82F6] transition-colors">
                Support
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
