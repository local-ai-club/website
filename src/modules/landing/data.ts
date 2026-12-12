export interface LandingEntry {
  href: "/directory" | "/benchmarks" | "/topics" | "/feed";
  title: string;
  detail: string;
}

export const LANDING_ENTRIES: readonly LandingEntry[] = [
  {
    href: "/directory",
    title: "工具目录",
    detail: "按分类、平台、算力门槛筛选本地 AI 工具，每条都标注核实日期。",
  },
  {
    href: "/benchmarks",
    title: "实测榜单",
    detail: "本地大模型在真实硬件上的推理速度与题集通过率。",
  },
  {
    href: "/topics",
    title: "技术方案",
    detail: "推理方案、量化格式、硬件选型与本地知识库的路线取舍。",
  },
  {
    href: "/feed",
    title: "最新动态",
    detail: "本地 AI 领域的版本发布、博客文章、论文与讨论。",
  },
] as const;

export type HardwareSpecimenId = "unified-desktop" | "workstation" | "discrete-gpu";

export interface HardwareSpecimen {
  id: HardwareSpecimenId;
  name: string;
  architecture: string;
  summary: string;
  bottleneck: string;
  backends: string;
  directoryHref: string;
  directoryLabel: string;
  imageSrc: string;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
  imagePosition: string;
}

export interface MemoryPrinciple {
  title: string;
  detail: string;
}

export const MEMORY_PRINCIPLES: readonly MemoryPrinciple[] = [
  {
    title: "内存容量决定能不能装下",
    detail:
      "模型权重、KV Cache 上下文与运行时开销需要放进同一池显存或统一内存；溢出到系统内存后，每个 token 都要跨总线搬运。",
  },
  {
    title: "内存带宽决定生成速度",
    detail:
      "逐个生成 token 阶段受内存带宽限制：每输出一个词，引擎都要把整份权重完整读一遍，带宽越高、量化体积越小，吐字越快。",
  },
  {
    title: "软件后端决定硬件能不能用满",
    detail:
      "同一份 GGUF 可跨平台运行，但实际性能取决于引擎是否支持对应的底层后端（CUDA、Metal / MLX、ROCm、Vulkan）。",
  },
] as const;

export const HARDWARE_SPECIMENS: readonly HardwareSpecimen[] = [
  {
    id: "unified-desktop",
    name: "统一内存桌面主机",
    architecture: "共享内存池",
    summary:
      "CPU 与 GPU 直接访问同一块统一内存，省去内存与显存之间的反复拷贝。估算能跑多大的模型时，需要扣除系统占用并留意 GPU 可分配上限。",
    bottleneck: "容量灵活，解码速度受统一内存总线带宽约束",
    backends: "Metal、MLX、GGUF",
    directoryHref: "/directory?platform=macos",
    directoryLabel: "看 macOS 可用工具",
    imageSrc: "/images/landing/mac-mini-m4.webp",
    imageWidth: 1600,
    imageHeight: 1000,
    imageAlt: "紧凑型统一内存桌面主机硬件示意",
    imagePosition: "50% 50%",
  },
  {
    id: "workstation",
    name: "桌面大内存工作站",
    architecture: "大统一内存",
    summary:
      "以紧凑桌面体积提供大容量统一内存池，可直接装下高参数量化权重与长上下文 KV Cache，并原生兼容完整的 Linux 容器与服务端推理生态。",
    bottleneck: "大参数装得下，但吞吐受共享内存带宽上限约束",
    backends: "CUDA、vLLM、SGLang、GGUF",
    directoryHref: "/directory?platform=linux",
    directoryLabel: "看 Linux 可用工具",
    imageSrc: "/images/landing/dgx-spark.webp",
    imageWidth: 1600,
    imageHeight: 1000,
    imageAlt: "紧凑型桌面大内存工作站硬件示意",
    imagePosition: "50% 50%",
  },
  {
    id: "discrete-gpu",
    name: "高带宽独立显卡",
    architecture: "独立显存",
    summary:
      "独立高带宽显存让逐 token 解码、并发推理与多模态生成都具备最高单卡吞吐。选型优先级通常是先看显存容量，再看显存带宽，最后才是峰值算力。",
    bottleneck: "单卡显存容量固定，超限时需降低量化精度或分层卸载",
    backends: "CUDA、ROCm、Vulkan、GGUF",
    directoryHref: "/directory?hardware=gpu",
    directoryLabel: "看需要独立显卡的工具",
    imageSrc: "/images/landing/rtx-5090-fe.webp",
    imageWidth: 1600,
    imageHeight: 1000,
    imageAlt: "双风道高带宽独立显卡硬件示意",
    imagePosition: "50% 50%",
  },
] as const;
