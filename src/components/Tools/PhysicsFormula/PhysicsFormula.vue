<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const searchQuery = ref('')

const categories = computed(() => [
  {
    id: 'mechanics',
    title: isEn.value ? 'Mechanics' : '力学',
    icon: '⚙️',
    formulas: [
      { name: isEn.value ? 'Velocity' : '速度', formula: 'v = Δx / Δt', unit: 'm/s', desc: isEn.value ? 'Rate of motion, displacement divided by time' : '物体运动的快慢，等于位移除以时间' },
      { name: isEn.value ? 'Acceleration' : '加速度', formula: 'a = Δv / Δt', unit: 'm/s²', desc: isEn.value ? 'Rate of change of velocity over time' : '速度变化的快慢，等于速度变化量除以时间' },
      { name: isEn.value ? 'Uniformly Accelerated Motion' : '匀变速直线运动', formula: 'v = v₀ + at', unit: 'm/s', desc: isEn.value ? 'Velocity as a function of time' : '速度随时间的关系' },
      { name: isEn.value ? 'Displacement Formula' : '位移公式', formula: 'x = v₀t + ½at²', unit: 'm', desc: isEn.value ? 'Displacement as a function of time' : '位移与时间的关系' },
      { name: isEn.value ? 'Velocity-Displacement Formula' : '速度-位移公式', formula: 'v² - v₀² = 2ax', unit: 'm²/s²', desc: isEn.value ? 'Relation between velocity and displacement' : '速度与位移的关系' },
      { name: isEn.value ? 'Gravity' : '重力', formula: 'G = mg', unit: 'N', desc: isEn.value ? 'Gravitational force on an object, g ≈ 9.8 m/s²' : '物体受到的重力，G为重力，m为质量，g≈9.8m/s²' },
      { name: isEn.value ? 'Hooke\'s Law' : '胡克定律', formula: 'F = -kx', unit: 'N', desc: isEn.value ? 'Spring force vs. deformation, k is spring constant' : '弹簧的弹力与形变量的关系，k为劲度系数' },
      { name: isEn.value ? 'Kinetic Friction' : '滑动摩擦力', formula: 'f = μN', unit: 'N', desc: isEn.value ? 'Friction equals friction coefficient times normal force' : '摩擦力等于摩擦系数乘以正压力' },
      { name: isEn.value ? 'Universal Gravitation' : '万有引力', formula: 'F = G·m₁m₂/r²', unit: 'N', desc: isEn.value ? 'Gravitational force between two masses, G = 6.67×10⁻¹¹ N·m²/kg²' : '任意两物体间的引力，G=6.67×10⁻¹¹N·m²/kg²' },
      { name: isEn.value ? 'First Cosmic Velocity' : '第一宇宙速度', formula: 'v = √(gR)', unit: 'm/s', desc: isEn.value ? 'Low-Earth orbital velocity, R is Earth radius' : '近地卫星环绕速度，R为地球半径' },
      { name: isEn.value ? 'Momentum' : '动量', formula: 'p = mv', unit: 'kg·m/s', desc: isEn.value ? 'Physical quantity of an object in motion' : '物体运动状态的物理量' },
      { name: isEn.value ? 'Impulse-Momentum Theorem' : '动量定理', formula: 'Ft = Δp', unit: 'N·s', desc: isEn.value ? 'Net impulse equals change in momentum' : '合外力的冲量等于动量的变化' },
      { name: isEn.value ? 'Conservation of Momentum' : '动量守恒定律', formula: 'm₁v₁ + m₂v₂ = m₁v₁\' + m₂v₂\'', unit: 'kg·m/s', desc: isEn.value ? 'Momentum is conserved when net external force is zero' : '系统不受外力或合外力为零时动量守恒' },
      { name: isEn.value ? 'Work' : '功', formula: 'W = F·x·cosθ', unit: 'J', desc: isEn.value ? 'Work done by a force on an object' : '力对物体做的功' },
      { name: isEn.value ? 'Power' : '功率', formula: 'P = W/t = Fv', unit: 'W', desc: isEn.value ? 'Rate of doing work' : '做功的快慢' },
      { name: isEn.value ? 'Kinetic Energy' : '动能', formula: 'Ek = ½mv²', unit: 'J', desc: isEn.value ? 'Energy possessed by an object due to motion' : '物体由于运动而具有的能量' },
      { name: isEn.value ? 'Work-Energy Theorem' : '动能定理', formula: 'W = ΔEk', unit: 'J', desc: isEn.value ? 'Net work equals change in kinetic energy' : '合外力做的功等于动能的变化' },
      { name: isEn.value ? 'Gravitational Potential Energy' : '重力势能', formula: 'Ep = mgh', unit: 'J', desc: isEn.value ? 'Energy possessed by an object due to height' : '物体由于高度而具有的能量' },
      { name: isEn.value ? 'Conservation of Mechanical Energy' : '机械能守恒', formula: 'Ek₁ + Ep₁ = Ek₂ + Ep₂', unit: 'J', desc: isEn.value ? 'Conserved when only gravity does work' : '只有重力做功时，机械能守恒' },
      { name: isEn.value ? 'Kepler\'s Third Law' : '开普勒第三定律', formula: 'T²/r³ = 4π²/GM', unit: 's²/m³', desc: isEn.value ? 'Square of orbital period is proportional to cube of semi-major axis' : '行星轨道周期的平方与半轴立方成正比' },
    ]
  },
  {
    id: 'thermodynamics',
    title: isEn.value ? 'Thermodynamics' : '热学',
    icon: '🌡️',
    formulas: [
      { name: isEn.value ? 'Thermodynamic Temperature' : '热力学温度', formula: 'T = t + 273.15', unit: 'K', desc: isEn.value ? 'Conversion between Celsius and Kelvin' : '摄氏度与热力学温度的换算' },
      { name: isEn.value ? 'Ideal Gas Law' : '理想气体状态方程', formula: 'PV = nRT', unit: 'Pa·m³', desc: isEn.value ? 'P: pressure, V: volume, n: moles, R = 8.314 J/(mol·K)' : 'P为压强，V为体积，n为物质的量，R=8.314J/(mol·K)' },
      { name: isEn.value ? 'Ideal Gas Law (Molecular)' : '理想气体状态方程(普适)', formula: 'PV = NkT', unit: 'Pa·m³', desc: isEn.value ? 'N: molecule count, k = 1.38×10⁻²³ J/K (Boltzmann constant)' : 'N为分子数，k=1.38×10⁻²³J/K为玻尔兹曼常数' },
      { name: isEn.value ? 'Heat Transfer' : '热量计算', formula: 'Q = cmΔT', unit: 'J', desc: isEn.value ? 'Heat absorbed or released, c is specific heat capacity' : '物体吸收或放出的热量，c为比热容' },
      { name: isEn.value ? 'Thermal Efficiency' : '热效率', formula: 'η = W/Q₁ = 1 - Q₂/Q₁', unit: '%', desc: isEn.value ? 'Heat engine efficiency: W output work, Q₁ absorbed, Q₂ rejected' : '热机效率，W为输出功，Q₁为吸热，Q₂为放热' },
      { name: isEn.value ? 'First Law of Thermodynamics' : '热力学第一定律', formula: 'ΔU = Q - W', unit: 'J', desc: isEn.value ? 'Internal energy change equals heat added minus work done' : '内能变化等于吸收热量减去对外做的功' },
      { name: isEn.value ? 'Molecular Kinetic Energy' : '分子动能', formula: 'Ek = ½mv² = ³⁄₂kT', unit: 'J', desc: isEn.value ? 'Average molecular kinetic energy is proportional to temperature' : '理想气体分子平均动能与温度成正比' },
      { name: isEn.value ? 'Molecular Potential Energy' : '分子势能', formula: isEn.value ? 'Ep ≈ 0 (ideal gas)' : 'Ep ≈ 0（理想气体）', unit: 'J', desc: isEn.value ? 'Negligible for an ideal gas' : '理想气体分子势能忽略不计' },
      { name: isEn.value ? 'Brownian Motion' : '布朗运动', formula: 'Δx ∝ √t', unit: 'm', desc: isEn.value ? 'Displacement of suspended particles is proportional to √t' : '悬浮粒子位移与时间的平方根成正比' },
      { name: isEn.value ? 'Avogadro Constant' : '阿伏加德罗常数', formula: 'NA = 6.02×10²³ mol⁻¹', unit: 'mol⁻¹', desc: isEn.value ? 'Number of particles per mole of substance' : '1mol物质含有的粒子数' },
    ]
  },
  {
    id: 'electromagnetism',
    title: isEn.value ? 'Electromagnetism' : '电磁学',
    icon: '⚡',
    formulas: [
      { name: isEn.value ? 'Coulomb\'s Law' : '库仑定律', formula: 'F = k·q₁q₂/r²', unit: 'N', desc: isEn.value ? 'Electrostatic force between point charges, k = 9×10⁹ N·m²/C²' : '点电荷间的静电力，k=9×10⁹N·m²/C²' },
      { name: isEn.value ? 'Electric Field Strength' : '电场强度', formula: 'E = F/q = kQ/r²', unit: 'N/C', desc: isEn.value ? 'Strength and direction of an electric field' : '描述电场的强弱和方向' },
      { name: isEn.value ? 'Electric Potential' : '电势', formula: 'φ = Ep/q = kQ/r', unit: 'V', desc: isEn.value ? 'Electric potential energy per unit positive charge' : '单位正电荷在电场中的电势能' },
      { name: isEn.value ? 'Potential Difference' : '电势差', formula: 'U = W/q = Ed', unit: 'V', desc: isEn.value ? 'Difference in electric potential between two points' : '两点间的电势之差' },
      { name: isEn.value ? 'Capacitance' : '电容', formula: 'C = Q/U', unit: 'F', desc: isEn.value ? 'Ability of a capacitor to store electric charge' : '电容器容纳电荷的能力' },
      { name: isEn.value ? 'Parallel-Plate Capacitance' : '电容定义', formula: 'C = ε₀εrS/d', unit: 'F', desc: isEn.value ? 'Parallel-plate capacitor, ε₀ = 8.85×10⁻¹² C²/(N·m²)' : '平行板电容器电容，ε₀=8.85×10⁻¹²C²/(N·m²)' },
      { name: isEn.value ? 'Ohm\'s Law' : '欧姆定律', formula: 'I = U/R', unit: 'A', desc: isEn.value ? 'Current is proportional to voltage and inversely proportional to resistance' : '电流与电压成正比，与电阻成反比' },
      { name: isEn.value ? 'Resistance Law' : '电阻定律', formula: 'R = ρL/S', unit: 'Ω', desc: isEn.value ? 'Resistance is proportional to length and inversely to cross-sectional area' : '导体的电阻与长度成正比，与截面积成反比' },
      { name: isEn.value ? 'Electric Power' : '电功率', formula: 'P = UI = I²R = U²/R', unit: 'W', desc: isEn.value ? 'Power consumed by a circuit' : '电路消耗的功率' },
      { name: isEn.value ? 'Joule\'s Law' : '焦耳定律', formula: 'Q = I²Rt', unit: 'J', desc: isEn.value ? 'Heat generated by electric current through a conductor' : '电流通过导体产生的热量' },
      { name: isEn.value ? 'Magnetic Flux Density' : '磁感应强度', formula: 'B = F/(IL)', unit: 'T', desc: isEn.value ? 'Strength and direction of a magnetic field' : '描述磁场的强弱和方向' },
      { name: isEn.value ? 'Ampere Force' : '安培力', formula: 'F = BIL sinθ', unit: 'N', desc: isEn.value ? 'Force on a current-carrying wire in a magnetic field' : '通电导线在磁场中受的力' },
      { name: isEn.value ? 'Lorentz Force' : '洛伦兹力', formula: 'F = qvB sinθ', unit: 'N', desc: isEn.value ? 'Force on a moving charge in a magnetic field' : '运动电荷在磁场中受的力' },
      { name: isEn.value ? 'Electromagnetic Induction' : '电磁感应', formula: 'E = n·ΔΦ/Δt', unit: 'V', desc: isEn.value ? 'Induced EMF in a coil with n turns' : '线圈中感应电动势，n为匝数' },
      { name: isEn.value ? 'Motional EMF' : '运动感应电动势', formula: 'E = BLv', unit: 'V', desc: isEn.value ? 'EMF induced by a conductor cutting magnetic field lines' : '导体切割磁感线产生的电动势' },
      { name: isEn.value ? 'Self-Induced EMF' : '自感电动势', formula: 'E = L·ΔI/Δt', unit: 'V', desc: isEn.value ? 'EMF induced by changing current in the coil itself' : '线圈自身电流变化产生的电动势' },
      { name: isEn.value ? 'Inductive Reactance' : '感抗', formula: 'XL = 2πfL', unit: 'Ω', desc: isEn.value ? 'Opposition of an inductor to AC current' : '电感对交流电的阻碍作用' },
      { name: isEn.value ? 'Capacitive Reactance' : '容抗', formula: 'XC = 1/(2πfC)', unit: 'Ω', desc: isEn.value ? 'Opposition of a capacitor to AC current' : '电容对交流电的阻碍作用' },
      { name: isEn.value ? 'Impedance' : '阻抗', formula: 'Z = √(R² + (XL - XC)²)', unit: 'Ω', desc: isEn.value ? 'Total opposition in an AC circuit' : '交流电路的总阻碍' },
      { name: isEn.value ? 'Transformer' : '变压器', formula: 'U₁/U₂ = n₁/n₂ = I₂/I₁', unit: '', desc: isEn.value ? 'Voltage ratio equals turns ratio of primary and secondary coils' : '原副线圈电压比等于匝数比' },
    ]
  },
  {
    id: 'waves',
    title: isEn.value ? 'Waves' : '波动学',
    icon: '🌊',
    formulas: [
      { name: isEn.value ? 'Wave Speed' : '波速', formula: 'v = λf = λ/T', unit: 'm/s', desc: isEn.value ? 'Wave propagation speed, wavelength times frequency' : '波传播的速度，等于波长乘以频率' },
      { name: isEn.value ? 'SHM Displacement' : '简谐振动位移', formula: 'x = A cos(ωt + φ₀)', unit: 'm', desc: isEn.value ? 'A: amplitude, ω: angular frequency, φ₀: initial phase' : 'A为振幅，ω为角频率，φ₀为初相位' },
      { name: isEn.value ? 'SHM Velocity' : '简谐振动速度', formula: 'v = -Aω sin(ωt + φ₀)', unit: 'm/s', desc: isEn.value ? 'Velocity is the derivative of displacement' : '速度是位移的导数' },
      { name: isEn.value ? 'SHM Acceleration' : '简谐振动加速度', formula: 'a = -Aω² cos(ωt + φ₀)', unit: 'm/s²', desc: isEn.value ? 'Proportional and opposite to displacement' : '加速度与位移成正比，方向相反' },
      { name: isEn.value ? 'Spring Oscillator Period' : '弹簧振子周期', formula: 'T = 2π√(m/k)', unit: 's', desc: isEn.value ? 'm: mass, k: spring constant' : 'm为振子质量，k为劲度系数' },
      { name: isEn.value ? 'Simple Pendulum Period' : '单摆周期', formula: 'T = 2π√(L/g)', unit: 's', desc: isEn.value ? 'L: length, g: gravitational acceleration' : 'L为摆长，g为重力加速度' },
      { name: isEn.value ? 'Forced Resonance' : '受迫振动共振', formula: isEn.value ? 'f_res = f_drive' : 'f共振 = f驱动力', unit: 'Hz', desc: isEn.value ? 'Maximum amplitude when driving frequency equals natural frequency' : '当驱动力频率等于固有频率时振幅最大' },
      { name: isEn.value ? 'Doppler Effect' : '多普勒效应', formula: isEn.value ? 'f\' = f·(v ± v_obs)/(v ∓ v_src)' : 'f\' = f·(v ± v观)/(v ∓ v源)', unit: 'Hz', desc: isEn.value ? 'Observed frequency shift due to motion of source or observer' : '波源或观察者运动时观测频率的变化' },
      { name: isEn.value ? 'Interference Fringe Spacing' : '干涉条纹间距', formula: 'Δx = λL/d', unit: 'm', desc: isEn.value ? 'Double-slit fringe spacing, L: screen distance, d: slit spacing' : '双缝干涉条纹间距，L为屏距，d为缝距' },
      { name: isEn.value ? 'Optical Path Difference' : '光程差', formula: isEn.value ? 'Δ = r₂ - r₁ = kλ (bright)' : 'Δ = r₂ - r₁ = kλ（明纹）', unit: 'm', desc: isEn.value ? 'Path difference between two light beams' : '两束光的光程差' },
      { name: isEn.value ? 'Law of Refraction' : '折射定律', formula: 'n₁sinθ₁ = n₂sinθ₂', unit: '', desc: isEn.value ? 'Snell\'s Law' : '斯涅尔定律' },
      { name: isEn.value ? 'Critical Angle' : '临界角', formula: 'sinθc = n₂/n₁', unit: '', desc: isEn.value ? 'Critical angle for total internal reflection' : '全反射临界角' },
      { name: isEn.value ? 'Thin Lens Equation' : '透镜成像公式', formula: '1/u + 1/v = 1/f', unit: 'm⁻¹', desc: isEn.value ? 'u: object distance, v: image distance, f: focal length' : 'u为物距，v为像距，f为焦距' },
      { name: isEn.value ? 'Magnification' : '放大率', formula: 'β = |v|/u = h\'/h', unit: '', desc: isEn.value ? 'Ratio of image height to object height' : '像高与物高的比值' },
    ]
  },
  {
    id: 'optics',
    title: isEn.value ? 'Optics' : '光学',
    icon: '💡',
    formulas: [
      { name: isEn.value ? 'Speed of Light' : '光的波长', formula: 'c = λf', unit: 'm/s', desc: isEn.value ? 'Speed of light equals wavelength times frequency, c = 3×10⁸ m/s' : '光速等于波长乘以频率，c=3×10⁸m/s' },
      { name: isEn.value ? 'Refractive Index' : '折射率', formula: 'n = c/v = sinθ₁/sinθ₂', unit: '', desc: isEn.value ? 'Ratio of light speed in vacuum to medium' : '光在介质中的速度比' },
      { name: isEn.value ? 'Absolute Refractive Index' : '绝对折射率', formula: 'n = c/v', unit: '', desc: isEn.value ? 'Refractive index from vacuum into a medium' : '光从真空进入介质的折射率' },
      { name: isEn.value ? 'Relative Refractive Index' : '相对折射率', formula: 'n₂₁ = n₂/n₁ = v₁/v₂', unit: '', desc: isEn.value ? 'Refractive index from medium 1 into medium 2' : '光从介质1进入介质2的折射率' },
      { name: isEn.value ? 'Total Internal Reflection' : '全反射条件', formula: isEn.value ? 'θ ≥ θc and n₁ > n₂' : 'θ ≥ θc 且 n₁ > n₂', unit: '', desc: isEn.value ? 'Light traveling from denser to rarer medium' : '光从光密介质到光疏介质' },
      { name: isEn.value ? 'Gaussian Lens Formula' : '透镜成像', formula: '1/f = 1/u + 1/v', unit: 'm⁻¹', desc: isEn.value ? 'Gaussian lens equation' : '高斯公式' },
      { name: isEn.value ? 'Lensmaker\'s Equation' : '像方焦距', formula: '1/f = (n-1)(1/R₁ - 1/R₂)', unit: 'm⁻¹', desc: isEn.value ? 'Focal length of a thin lens' : '薄透镜焦距公式' },
      { name: isEn.value ? 'Microscope Magnification' : '显微镜放大率', formula: isEn.value ? 'M = (25cm/f_e) × (L/f_o)' : 'M = 25cm/f目 × L/f物', unit: '', desc: isEn.value ? 'L: tube length, f: focal lengths' : 'L为镜筒长，f为焦距' },
      { name: isEn.value ? 'Telescope Magnification' : '望远镜角放大率', formula: isEn.value ? 'M = f_o / f_e' : 'M = f物/f目', unit: '', desc: isEn.value ? 'Ratio of objective to eyepiece focal length' : '物镜焦距与目镜焦距之比' },
      { name: isEn.value ? 'Optical Path Length' : '光程', formula: 'L = n·s', unit: 'm', desc: isEn.value ? 'Optical path traveled by light in a medium' : '光在介质中走过的路程' },
      { name: isEn.value ? 'Bright Fringe Condition' : '明纹条件', formula: 'Δ = kλ', unit: 'm', desc: isEn.value ? 'Constructive interference' : '干涉明纹' },
      { name: isEn.value ? 'Dark Fringe Condition' : '暗纹条件', formula: 'Δ = (2k+1)λ/2', unit: 'm', desc: isEn.value ? 'Destructive interference' : '干涉暗纹' },
      { name: isEn.value ? 'Grating Equation' : '光栅方程', formula: 'd sinθ = kλ', unit: '', desc: isEn.value ? 'Diffraction grating maxima' : '光栅衍射' },
      { name: isEn.value ? 'Rayleigh Criterion' : '最小分辨角', formula: 'θ = 1.22λ/D', unit: 'rad', desc: isEn.value ? 'Diffraction limit of a circular aperture' : '圆形孔径的衍射极限' },
      { name: isEn.value ? 'Malus\'s Law' : '偏振定律', formula: 'I = I₀cos²θ', unit: '', desc: isEn.value ? 'Polarized light intensity' : '马吕斯定律' },
    ]
  },
  {
    id: 'modern',
    title: isEn.value ? 'Modern Physics' : '近代物理',
    icon: '⚛️',
    formulas: [
      { name: isEn.value ? 'Photon Energy' : '光子能量', formula: 'E = hν = hc/λ', unit: 'J', desc: isEn.value ? 'h = 6.63×10⁻³⁴ J·s (Planck constant)' : 'h=6.63×10⁻³⁴J·s为普朗克常数' },
      { name: isEn.value ? 'Photoelectric Effect' : '光电效应', formula: 'Ek = hν - W₀', unit: 'J', desc: isEn.value ? 'Maximum kinetic energy of photoelectrons' : '光电子的最大动能' },
      { name: isEn.value ? 'Work Function' : '逸出功', formula: 'W₀ = hν₀ = hc/λ₀', unit: 'J', desc: isEn.value ? 'Minimum energy to eject an electron from a metal' : '使电子逸出金属所需的最小能量' },
      { name: isEn.value ? 'Bohr Energy Levels' : '玻尔能级', formula: 'En = -13.6eV/n²', unit: 'eV', desc: isEn.value ? 'Hydrogen atom energy levels' : '氢原子能量公式' },
      { name: isEn.value ? 'Energy Transition' : '能级跃迁', formula: isEn.value ? 'hν = E_i - E_f' : 'hν = E初 - E终', unit: 'J', desc: isEn.value ? 'Photon frequency from energy level difference' : '光子频率与两能级能量差' },
      { name: isEn.value ? 'de Broglie Wavelength' : '德布罗意波', formula: 'λ = h/p = h/(mv)', unit: 'm', desc: isEn.value ? 'Matter wave wavelength' : '物质波波长' },
      { name: isEn.value ? 'Uncertainty Principle' : '不确定关系', formula: 'Δx·Δp ≥ h/(4π)', unit: 'J·s', desc: isEn.value ? 'Heisenberg uncertainty principle' : '海森堡不确定性原理' },
      { name: isEn.value ? 'Relativistic Mass' : '相对论质量', formula: 'm = m₀/√(1-v²/c²)', unit: 'kg', desc: isEn.value ? 'Mass-velocity relation' : '质速关系' },
      { name: isEn.value ? 'Mass-Energy Equivalence' : '质能方程', formula: 'E = mc²', unit: 'J', desc: isEn.value ? 'Einstein\'s mass-energy equation' : '爱因斯坦质能方程' },
      { name: isEn.value ? 'Relativistic Kinetic Energy' : '动能(相对论)', formula: 'Ek = mc² - m₀c²', unit: 'J', desc: isEn.value ? 'Relativistic kinetic energy' : '相对论动能' },
      { name: isEn.value ? 'Time Dilation' : '时间膨胀', formula: 'Δt = Δt₀/√(1-v²/c²)', unit: 's', desc: isEn.value ? 'Moving clocks run slower' : '动钟变慢' },
      { name: isEn.value ? 'Length Contraction' : '长度收缩', formula: 'L = L₀√(1-v²/c²)', unit: 'm', desc: isEn.value ? 'Moving rods contract along motion' : '动尺收缩' },
      { name: isEn.value ? 'Nuclear Reaction Energy' : '核反应方程', formula: 'E = Δm·c²', unit: 'J', desc: isEn.value ? 'Energy released from mass defect' : '质量亏损释放的能量' },
      { name: isEn.value ? 'Half-Life' : '半衰期', formula: 'N = N₀(½)^(t/T)', unit: '', desc: isEn.value ? 'Radioactive decay' : '放射性衰变' },
      { name: isEn.value ? 'Decay Constant' : '衰变常数', formula: 'λ = ln2/T₁/₂', unit: 's⁻¹', desc: isEn.value ? 'Radioactive decay rate constant' : '衰变速率常数' },
    ]
  },
  {
    id: 'circuits',
    title: isEn.value ? 'Circuits & Induction' : '电路与磁感应',
    icon: '🔌',
    formulas: [
      { name: isEn.value ? 'Electric Current' : '电流', formula: 'I = q/t', unit: 'A', desc: isEn.value ? 'Charge passing through a cross-section per unit time' : '单位时间内通过导体截面的电量' },
      { name: isEn.value ? 'Voltage' : '电压', formula: 'U = W/q', unit: 'V', desc: isEn.value ? 'Potential difference, work per unit charge' : '电势差，搬运单位电荷所做的功' },
      { name: isEn.value ? 'Resistance' : '电阻', formula: 'R = ρL/S', unit: 'Ω', desc: isEn.value ? 'Opposition of a conductor to electric current' : '导体对电流的阻碍作用' },
      { name: isEn.value ? 'Power' : '功率', formula: 'P = UI = I²R = U²/R', unit: 'W', desc: isEn.value ? 'Power consumed by an electrical load' : '用电器消耗的功率' },
      { name: isEn.value ? 'Series Resistance' : '串联电阻', formula: isEn.value ? 'R_total = R₁ + R₂ + ...' : 'R总 = R₁ + R₂ + ...', unit: 'Ω', desc: isEn.value ? 'Total resistance equals sum of resistances' : '总电阻等于各电阻之和' },
      { name: isEn.value ? 'Parallel Resistance' : '并联电阻', formula: isEn.value ? '1/R_total = 1/R₁ + 1/R₂ + ...' : '1/R总 = 1/R₁ + 1/R₂ + ...', unit: 'Ω', desc: isEn.value ? 'Reciprocal of total resistance equals sum of reciprocals' : '总电阻的倒数等于各电阻倒数之和' },
      { name: isEn.value ? 'Electromotive Force' : '电动势', formula: 'ε = I(R+r)', unit: 'V', desc: isEn.value ? 'Ability of a source to convert energy into electrical energy' : '电源把其他能转化为电能的能力' },
      { name: isEn.value ? 'Output Power' : '输出功率', formula: isEn.value ? 'P_out = UI = ε²R/(R+r)²' : 'P输出 = UI = ε²R/(R+r)²', unit: 'W', desc: isEn.value ? 'Power delivered by a source' : '电源输出功率' },
      { name: isEn.value ? 'Max Output Power' : '最大输出功率', formula: 'Pmax = ε²/(4r)', unit: 'W', desc: isEn.value ? 'Achieved when R = r' : '当R=r时取得' },
      { name: isEn.value ? 'Magnetic Flux' : '磁通量', formula: 'Φ = BS cosθ', unit: 'Wb', desc: isEn.value ? 'Magnetic field lines passing through a closed loop' : '穿过闭合回路的磁感线条数' },
      { name: isEn.value ? 'Faraday\'s Law' : '法拉第电磁感应', formula: 'E = nΔΦ/Δt', unit: 'V', desc: isEn.value ? 'Induced EMF is proportional to rate of change of flux' : '线圈中感应电动势与磁通量变化率成正比' },
      { name: isEn.value ? 'Lenz\'s Law (Motional)' : '楞次定律', formula: 'E = BLv sinθ', unit: 'V', desc: isEn.value ? 'Induced EMF in a conductor cutting magnetic field lines' : '导体切割磁感线的感应电动势' },
      { name: isEn.value ? 'Self-Inductance' : '自感系数', formula: 'L = μ₀N²S/l', unit: 'H', desc: isEn.value ? 'Self-inductance of a solenoid coil' : '线圈的自感系数' },
      { name: isEn.value ? 'Inductor Energy' : '线圈储能', formula: 'E = ½LI²', unit: 'J', desc: isEn.value ? 'Magnetic energy stored in an inductor' : '电感线圈储存的磁场能' },
    ]
  },
  {
    id: 'rotation',
    title: isEn.value ? 'Rotation & Oscillation' : '转动与振动',
    icon: '🔄',
    formulas: [
      { name: isEn.value ? 'Angular Velocity' : '角速度', formula: 'ω = Δθ/Δt = 2π/T = 2πf', unit: 'rad/s', desc: isEn.value ? 'Rate of rotation of a rigid body' : '刚体转动的快慢' },
      { name: isEn.value ? 'Linear Velocity' : '线速度', formula: 'v = ωr', unit: 'm/s', desc: isEn.value ? 'Linear speed at radius r from rotation axis' : '刚体上某点的线速度与角速度的关系' },
      { name: isEn.value ? 'Centripetal Acceleration' : '向心加速度', formula: 'a = ω²r = v²/r', unit: 'm/s²', desc: isEn.value ? 'Directed toward the center of the circle' : '指向圆心' },
      { name: isEn.value ? 'Centripetal Force' : '向心力', formula: 'F = mω²r = mv²/r', unit: 'N', desc: isEn.value ? 'Force required to maintain circular motion' : '维持圆周运动所需的力' },
      { name: isEn.value ? 'Torque' : '力矩', formula: 'M = FL sinθ', unit: 'N·m', desc: isEn.value ? 'Rotational effect of a force about an axis' : '力对转动轴的转动效果' },
      { name: isEn.value ? 'Rotational Dynamics' : '转动定律', formula: 'M = Jα', unit: 'N·m', desc: isEn.value ? 'J: moment of inertia, α: angular acceleration' : 'J为转动惯量，α为角加速度' },
      { name: isEn.value ? 'Angular Momentum' : '角动量', formula: 'L = Jω', unit: 'kg·m²/s', desc: isEn.value ? 'Product of moment of inertia and angular velocity' : '刚体转动惯量与角速度的乘积' },
      { name: isEn.value ? 'Conservation of Angular Momentum' : '角动量守恒', formula: 'J₁ω₁ = J₂ω₂', unit: 'kg·m²/s', desc: isEn.value ? 'Conserved when net external torque is zero' : '合外力矩为零时角动量守恒' },
      { name: isEn.value ? 'Rotational Kinetic Energy' : '动能(转动)', formula: 'Ek = ½Jω²', unit: 'J', desc: isEn.value ? 'Kinetic energy of a rotating rigid body' : '刚体转动动能' },
      { name: isEn.value ? 'Simple Harmonic Motion' : '简谐运动', formula: 'x = A cos(ωt + φ)', unit: 'm', desc: isEn.value ? 'Restoring force is proportional to displacement' : '回复力与位移成正比' },
      { name: isEn.value ? 'Spring Oscillator' : '弹簧振子', formula: 'ω = √(k/m)', unit: 'rad/s', desc: isEn.value ? 'Angular frequency' : '角频率' },
      { name: isEn.value ? 'Simple Pendulum' : '单摆', formula: 'ω = √(g/L)', unit: 'rad/s', desc: isEn.value ? 'Small-angle pendulum angular frequency' : '小角度单摆角频率' },
      { name: isEn.value ? 'Resonant Frequency' : '共振频率', formula: 'f = 1/(2π)√(k/m)', unit: 'Hz', desc: isEn.value ? 'Resonance' : '共振' },
    ]
  },
])

// 过滤公式
const filteredCategories = computed(() => {
  const base = activeCategory.value
    ? categories.value.filter(c => c.id === activeCategory.value)
    : categories.value

  if (searchQuery.value.trim()) {
    const query = searchQuery.value.trim().toLowerCase()
    return base
      .map(cat => ({
        ...cat,
        formulas: cat.formulas.filter(f =>
          f.name.toLowerCase().includes(query) ||
          f.formula.toLowerCase().includes(query) ||
          f.desc.toLowerCase().includes(query)
        )
      }))
      .filter(cat => cat.formulas.length > 0)
  }

  return base
})

const activeCategory = ref('')

const scrollToCategory = (catId: string) => {
  if (catId === 'all') {
    activeCategory.value = ''
    nextTick(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  } else if (activeCategory.value === catId) {
    activeCategory.value = ''
  } else {
    activeCategory.value = catId
    nextTick(() => document.getElementById(catId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
}
</script>

<template>
  <div class="flex flex-col mt-3 flex-1">
    <DetailHeader :title="isEn ? 'Physics Formula Reference' : '物理公式查询'"></DetailHeader>

    <div class="p-4 rounded-2xl bg-white space-y-4">
      <!-- 搜索 -->
      <div class="relative">
        <el-input
          v-model="searchQuery"
          :placeholder="isEn ? 'Search formula name or keyword...' : '搜索公式名称或关键词...'"
          size="large"
          clearable
        >
          <template #prefix>
            <span class="text-gray-400">🔍</span>
          </template>
        </el-input>
      </div>

      <!-- 分类导航 -->
      <div class="flex flex-wrap gap-2">
        <el-tag
          :type="activeCategory === '' ? 'primary' : 'info'"
          effect="plain"
          class="cursor-pointer hover:bg-orange-100"
          @click="scrollToCategory('all')"
        >
          {{ isEn ? 'All' : '全部' }}
        </el-tag>
        <el-tag
          v-for="cat in categories"
          :key="cat.id"
          :type="activeCategory === cat.id ? 'primary' : 'info'"
          effect="plain"
          class="cursor-pointer hover:bg-orange-100"
          @click="scrollToCategory(cat.id)"
        >
          {{ cat.icon }} {{ cat.title }}
        </el-tag>
      </div>

      <!-- 公式列表 -->
      <div class="space-y-6">
        <div v-for="cat in filteredCategories" :key="cat.id" :id="cat.id" class="border rounded-lg p-4">
          <h3 class="text-body-lg font-bold text-gray-800 mb-3">
            {{ cat.icon }} {{ cat.title }}
          </h3>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div
              v-for="(formula, idx) in cat.formulas"
              :key="idx"
              class="bg-gray-50 rounded-lg p-3 hover:bg-gray-100 transition-colors"
            >
              <div class="flex items-start justify-between">
                <div class="flex-1">
                  <div class="font-medium text-gray-800">{{ formula.name }}</div>
                  <div class="font-mono text-primary text-body-lg my-1">{{ formula.formula }}</div>
                  <div class="text-body-sm text-gray-500">{{ formula.desc }}</div>
                </div>
                <el-tag v-if="formula.unit" size="small" type="warning" class="ml-2">
                  {{ formula.unit }}
                </el-tag>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 无结果 -->
      <div v-if="filteredCategories.length === 0" class="text-center py-10 text-gray-400">
        {{ isEn ? 'No matching formulas found' : '未找到相关公式' }}
      </div>
    </div>

    <!-- 描述 -->
    <ToolDetail :title="isEn ? 'Description' : '描述'">
      <div v-if="isEn" class="text-body-sm leading-7 space-y-2">
        <p class="font-bold">Features</p>
        <p>Quick reference for physics formulas covering high school through university level.</p>
        <ul class="list-disc ml-5">
          <li><strong>Mechanics</strong>: Kinematics, Newton’s laws, work &amp; energy, momentum, gravitation</li>
          <li><strong>Thermodynamics</strong>: Gas laws, laws of thermodynamics, kinetic theory</li>
          <li><strong>Electromagnetism</strong>: Electrostatics, circuits, magnetic fields, induction</li>
          <li><strong>Waves</strong>: Mechanical &amp; light waves, Doppler effect, interference &amp; diffraction</li>
          <li><strong>Optics</strong>: Geometric optics, wave optics</li>
          <li><strong>Modern Physics</strong>: Photons, atomic physics, relativity, nuclear physics</li>
          <li><strong>Circuits &amp; Induction</strong>: DC circuits, electromagnetic induction, AC</li>
          <li><strong>Rotation &amp; Oscillation</strong>: Circular motion, moment of inertia, SHM</li>
        </ul>
        <br>
        <p class="font-bold">Usage</p>
        <p>Use the search box to find formulas quickly or browse by category tags. Each entry includes name, expression, unit, and explanation.</p>
      </div>
      <div v-else class="text-body-sm leading-7 space-y-2">
        <p class="font-bold">功能说明</p>
        <p>物理公式速查工具，涵盖高中至大学水平的主要物理公式。</p>
        <ul class="list-disc ml-5">
          <li><strong>力学</strong>：运动学、牛顿定律、功与能、动量、万有引力</li>
          <li><strong>热学</strong>：气体方程、热力学定律、分子动理论</li>
          <li><strong>电磁学</strong>：静电场、恒定电流、磁场、电磁感应</li>
          <li><strong>波动学</strong>：机械波、光波、多普勒效应、干涉衍射</li>
          <li><strong>光学</strong>：几何光学、波动光学</li>
          <li><strong>近代物理</strong>：光子理论、原子物理、相对论、原子核</li>
          <li><strong>电路与磁感应</strong>：直流电路、电磁感应、交流电</li>
          <li><strong>转动与振动</strong>：圆周运动、转动惯量、简谐运动</li>
        </ul>
        <br>
        <p class="font-bold">使用说明</p>
        <p>使用搜索框可以快速查找公式，或通过分类标签浏览。公式包含名称、表达式、单位、适用条件或释义。</p>
      </div>
    </ToolDetail>
  </div>
</template>

<style scoped>
</style>