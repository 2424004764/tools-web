<script setup lang="ts">
import { ref, computed } from 'vue'
import DetailHeader from '@/components/Layout/DetailHeader/DetailHeader.vue'
import ToolDetail from '@/components/Layout/ToolDetail/ToolDetail.vue'
import { useLocale } from '@/i18n'

const { isEn } = useLocale()

const quotes = [
  // ===== 第一卷 (1925-1937) =====
  // 《中国社会各阶级的分析》(1926)
  { text: '谁是我们的敌人？谁是我们的朋友？这个问题是革命的首要问题。', source: '《中国社会各阶级的分析》', year: '1926年' },

  // 《湖南农民运动考察报告》(1927)
  { text: '革命不是请客吃饭，不是做文章，不是绘画绣花，不能那样雅致，那样从容不迫，文质彬彬，那样温良恭俭让。', source: '《湖南农民运动考察报告》', year: '1927年' },
  { text: '矫枉必须过正，不过正不能矫枉。', source: '《湖南农民运动考察报告》', year: '1927年' },
  { text: '没有贫农，便没有革命。若否认他们，便是否认革命。若打击他们，便是打击革命。', source: '《湖南农民运动考察报告》', year: '1927年' },


  // 《井冈山的斗争》(1928)
  { text: '红军所以艰难奋战而不溃散，"支部建在连上"是一个重要原因。', source: '《井冈山的斗争》', year: '1928年' },

  // 《中国的红色政权为什么能够存在？》(1928)
  { text: '红色政权的长期存在并且发展，除了上述条件之外，还须有一个要紧的条件，就是共产党组织的有力量和它的政策的不错误。', source: '《中国的红色政权为什么能够存在？》', year: '1928年' },

  // 《关于纠正党内的错误思想》(1929)
  { text: '使党员注意社会经济的调查和研究，由此来决定斗争的策略和工作的方法。', source: '《关于纠正党内的错误思想》', year: '1929年' },

  // 《星星之火，可以燎原》(1930)
  { text: '星星之火，可以燎原。', source: '《星星之火，可以燎原》', year: '1930年' },
  { text: '它是站在海岸遥望海中已经看得见桅杆尖头了的一只航船，它是立于高山之巅远看东方已见光芒四射喷薄欲出的一轮朝日。', source: '《星星之火，可以燎原》', year: '1930年' },

  // 《反对本本主义》(1930)
  { text: '没有调查，就没有发言权。', source: '《反对本本主义》', year: '1930年' },
  { text: '调查就像"十月怀胎"，解决问题就像"一朝分娩"。', source: '《反对本本主义》', year: '1930年' },
  { text: '一切结论产生于调查情况的末尾，而不是在它的先头。', source: '《反对本本主义》', year: '1930年' },
  { text: '不根据实际情况进行讨论和审察，一味盲目执行，这种单纯建立在"上级"观念上的形式主义的态度是很不对的。', source: '《反对本本主义》', year: '1930年' },

  // 《必须注意经济工作》(1933)
  { text: '革命战争的激烈发展，要求我们动员群众，立即开展经济战线上的运动。', source: '《必须注意经济工作》', year: '1933年' },

  // 《我们的经济政策》(1934)
  { text: '贪污和浪费是极大的犯罪。', source: '《我们的经济政策》', year: '1934年' },
  { text: '财政的支出，应该根据节省的方针。', source: '《我们的经济政策》', year: '1934年' },

  // 《关心群众生活，注意工作方法》(1934)
  { text: '真正的铜墙铁壁是什么？是群众，是千百万真心实意地拥护革命的群众。', source: '《关心群众生活，注意工作方法》', year: '1934年' },
  { text: '要得到群众的拥护，就得关心群众的痛痒，就得真心实意地为群众谋利益。', source: '《关心群众生活，注意工作方法》', year: '1934年' },
  { text: '革命战争是群众的战争，只有动员群众才能进行战争，只有依靠群众才能进行战争。', source: '《关心群众生活，注意工作方法》', year: '1934年' },

  // 《论反对日本帝国主义的策略》(1935)
  { text: '长征是宣言书，长征是宣传队，长征是播种机。', source: '《论反对日本帝国主义的策略》', year: '1935年' },
  { text: '我们中华民族有同自己的敌人血战到底的气概，有在自力更生的基础上光复旧物的决心，有自立于世界民族之林的能力。', source: '《论反对日本帝国主义的策略》', year: '1935年' },

  // 《中国革命战争的战略问题》(1936)
  { text: '指挥员的正确的部署来源于正确的决心，正确的决心来源于正确的判断。', source: '《中国革命战争的战略问题》', year: '1936年' },
  { text: '读书是学习，使用也是学习，而且是更重要的学习。', source: '《中国革命战争的战略问题》', year: '1936年' },

  // 《实践论》(1937)
  { text: '真理的标准只能是社会的实践。', source: '《实践论》', year: '1937年' },
  { text: '你要知道梨子的滋味，你就得变革梨子，亲口吃一吃。', source: '《实践论》', year: '1937年' },
  { text: '通过实践而发现真理，又通过实践而证实真理和发展真理。', source: '《实践论》', year: '1937年' },
  { text: '理性认识依赖于感性认识，感性认识有待于发展到理性认识。', source: '《实践论》', year: '1937年' },
  { text: '实践、认识、再实践、再认识，这种形式，循环往复以至无穷。', source: '《实践论》', year: '1937年' },

  // 《矛盾论》(1937)
  { text: '事物发展的根本原因，不是在事物的外部而是在事物的内部，在于事物内部的矛盾性。', source: '《矛盾论》', year: '1937年' },
  { text: '外因是变化的条件，内因是变化的根据，外因通过内因而起作用。', source: '《矛盾论》', year: '1937年' },
  { text: '研究任何过程，如果是存在着两个以上矛盾的复杂过程的话，就要用全力找出它的主要矛盾。', source: '《矛盾论》', year: '1937年' },
  { text: '矛盾的普遍性和矛盾的特殊性的关系，就是矛盾的共性和个性的关系。', source: '《矛盾论》', year: '1937年' },

  // ===== 第二卷 (1937-1941) =====
  // 《论持久战》(1938)
  { text: '兵民是胜利之本。', source: '《论持久战》', year: '1938年' },
  { text: '武器是战争的重要因素，但不是决定的因素，决定的因素是人不是物。', source: '《论持久战》', year: '1938年' },
  { text: '战争的伟力之最深厚的根源，存在于民众之中。', source: '《论持久战》', year: '1938年' },
  { text: '政治是不流血的战争，战争是流血的政治。', source: '《论持久战》', year: '1938年' },
  { text: '防御中的进攻，持久中的速决，内线中的外线。', source: '《论持久战》', year: '1938年' },
  { text: '战争的目的不是别的，就是"保存自己，消灭敌人"。', source: '《论持久战》', year: '1938年' },

  // 《中国共产党在民族战争中的地位》(1938)
  { text: '政治路线确定之后，干部就是决定的因素。', source: '《中国共产党在民族战争中的地位》', year: '1938年' },
  { text: '学习的敌人是自己的满足，要认真学习一点东西，必须从不自满开始。', source: '《中国共产党在民族战争中的地位》', year: '1938年' },
  { text: '共产党员应是实事求是的模范，又是具有远见卓识的模范。', source: '《中国共产党在民族战争中的地位》', year: '1938年' },
  { text: '共产党员无论何时何地都不应把个人利益放在第一位，而应以个人利益服从于民族的和人民群众的利益。', source: '《中国共产党在民族战争中的地位》', year: '1938年' },

  // 《统一战线中的独立自主问题》(1938)
  { text: '用长期合作支持长期战争，就是说使阶级斗争服从于今天抗日的民族斗争。', source: '《统一战线中的独立自主问题》', year: '1938年' },

  // 《战争和战略问题》(1938)
  { text: '枪杆子里面出政权。', source: '《战争和战略问题》', year: '1938年' },
  { text: '每个共产党员都应懂得这个真理："枪杆子里面出政权"。', source: '《战争和战略问题》', year: '1938年' },

  // 《青年运动的方向》(1939)
  { text: '看一个青年是不是革命的，拿什么做标准呢？就是看他愿意不愿意、并且实行不实行和广大的工农群众结合在一块。', source: '《青年运动的方向》', year: '1939年' },

  // 《共产党人发刊词》(1939)
  { text: '统一战线，武装斗争，党的建设，是中国共产党在中国革命中战胜敌人的三个法宝，三个主要的法宝。', source: '《共产党人发刊词》', year: '1939年' },

  // 《纪念白求恩》(1939)
  { text: '毫不利己，专门利人。', source: '《纪念白求恩》', year: '1939年' },
  { text: '对技术精益求精。', source: '《纪念白求恩》', year: '1939年' },
  { text: '一个人的能力有大小，但只要有这点精神，就是一个高尚的人，一个纯粹的人，一个有道德的人，一个脱离了低级趣味的人，一个有益于人民的人。', source: '《纪念白求恩》', year: '1939年' },

  // 《新民主主义论》(1940)
  { text: '真理只有一个，而究竟谁发现了真理，不依靠主观的夸张，而依靠客观的实践。', source: '《新民主主义论》', year: '1940年' },
  { text: '民族的科学的大众的文化，就是人民大众反帝反封建的文化，就是新民主主义的文化，就是中华民族的新文化。', source: '《新民主主义论》', year: '1940年' },

  // 《论政策》(1940)
  { text: '利用矛盾，争取多数，反对少数，各个击破。', source: '《论政策》', year: '1940年' },

  // 《〈农村调查〉的序言和跋》(1941)
  { text: '群众是真正的英雄，而我们自己则往往是幼稚可笑的，不了解这一点，就不能得到起码的知识。', source: '《〈农村调查〉的序言和跋》', year: '1941年' },
  { text: '没有满腔的热忱，没有眼睛向下的决心，没有求知的渴望，没有放下臭架子、甘当小学生的精神，是一定不能做，也一定做不好的。', source: '《〈农村调查〉的序言和跋》', year: '1941年' },

  // ===== 第三卷 (1941-1945) =====
  // 《改造我们的学习》(1941)
  { text: '实事求是。', source: '《改造我们的学习》', year: '1941年' },
  { text: '"实事"就是客观存在着的一切事物，"是"就是客观事物的内部联系，即规律性，"求"就是我们去研究。', source: '《改造我们的学习》', year: '1941年' },

  // 《整顿党的作风》(1942)
  { text: '惩前毖后，治病救人。', source: '《整顿党的作风》', year: '1942年' },
  { text: '反对主观主义以整顿学风，反对宗派主义以整顿党风，反对党八股以整顿文风。', source: '《整顿党的作风》', year: '1942年' },

  // 《反对党八股》(1942)
  { text: '空话连篇，言之无物。', source: '《反对党八股》', year: '1942年' },
  { text: '装腔作势，借以吓人。', source: '《反对党八股》', year: '1942年' },
  { text: '到什么山上唱什么歌。', source: '《反对党八股》', year: '1942年' },
  { text: '看菜吃饭，量体裁衣。', source: '《反对党八股》', year: '1942年' },

  // 《在延安文艺座谈会上的讲话》(1942)
  { text: '生活是文艺创作的唯一源泉。', source: '《在延安文艺座谈会上的讲话》', year: '1942年' },
  { text: '有出息的文学家艺术家，必须到群众中去，必须长期地无条件地全心全意地到工农兵群众中去。', source: '《在延安文艺座谈会上的讲话》', year: '1942年' },

  // 《关于领导方法的若干问题》(1943)
  { text: '从群众中来，到群众中去。', source: '《关于领导方法的若干问题》', year: '1943年' },
  { text: '领导骨干和广大群众相结合。', source: '《关于领导方法的若干问题》', year: '1943年' },

  // 《组织起来》(1943)
  { text: '自己动手，丰衣足食。', source: '《组织起来》', year: '1943年' },

  // 《为人民服务》(1944)
  { text: '为人民服务。', source: '《为人民服务》', year: '1944年' },
  { text: '人固有一死，或重于泰山，或轻于鸿毛。', source: '《为人民服务》', year: '1944年' },
  { text: '为人民的利益而死，就比泰山还重；替法西斯卖力，替剥削人民和压迫人民的人去死，就比鸿毛还轻。', source: '《为人民服务》', year: '1944年' },
  { text: '只要我们为人民的利益坚持好的，为人民的利益改正错的，我们这个队伍就一定会兴旺起来。', source: '《为人民服务》', year: '1944年' },

  // 《必须学会做经济工作》(1945)
  { text: '任何地方必须十分爱惜人力物力，决不可只顾一时，滥用浪费。', source: '《必须学会做经济工作》', year: '1945年' },

  // 《论联合政府》(1945)
  { text: '人民，只有人民，才是创造世界历史的动力。', source: '《论联合政府》', year: '1945年' },
  { text: '理论和实践这样密切地相结合，是我们共产党人区别于其他任何政党的显著标志之一。', source: '《论联合政府》', year: '1945年' },
  { text: '紧紧地和中国人民站在一起，全心全意地为中国人民服务，就是这个军队的唯一的宗旨。', source: '《论联合政府》', year: '1945年' },
  { text: '共产党人必须随时准备坚持真理，因为任何真理都是符合于人民利益的。', source: '《论联合政府》', year: '1945年' },

  // 《愚公移山》(1945)
  { text: '下定决心，不怕牺牲，排除万难，去争取胜利。', source: '《愚公移山》', year: '1945年' },
  { text: '中国人民正在受难，我们有责任解救他们，我们要努力奋斗。', source: '《愚公移山》', year: '1945年' },

  // ===== 第四卷 (1945-1949) =====
  // 《抗日战争胜利后的时局和我们的方针》(1945)
  { text: '凡是反动的东西，你不打，他就不倒。这也和扫地一样，扫帚不到，灰尘照例不会自己跑掉。', source: '《抗日战争胜利后的时局和我们的方针》', year: '1945年' },

  // 《关于重庆谈判》(1945)
  { text: '前途是光明的，道路是曲折的。', source: '《关于重庆谈判》', year: '1945年' },
  { text: '世界上没有直路，要准备走曲折的路，不要贪便宜。', source: '《关于重庆谈判》', year: '1945年' },

  // 《和美国记者安娜·路易斯·斯特朗的谈话》(1946)
  { text: '一切反动派都是纸老虎。', source: '《和美国记者安娜·路易斯·斯特朗的谈话》', year: '1946年' },
  { text: '原子弹是美国反动派用来吓人的一只纸老虎，看样子可怕，实际上并不可怕。', source: '《和美国记者安娜·路易斯·斯特朗的谈话》', year: '1946年' },

  // 《集中优势兵力，各个歼灭敌人》(1946)
  { text: '集中优势兵力，各个歼灭敌人。', source: '《集中优势兵力，各个歼灭敌人》', year: '1946年' },

  // 《目前形势和我们的任务》(1947)
  { text: '不打无准备之仗，不打无把握之仗。', source: '《目前形势和我们的任务》', year: '1947年' },

  // 《关于目前党的政策中的几个重要问题》(1948)
  { text: '战略上藐视敌人，战术上重视敌人。', source: '《关于目前党的政策中的几个重要问题》', year: '1948年' },

  // 《关于情况的通报》(1948)
  { text: '政策和策略是党的生命，各级领导同志务必充分注意，万万不可粗心大意。', source: '《关于情况的通报》', year: '1948年' },

  // 《关于健全党委制》(1948)
  { text: '党委制是保证集体领导、防止个人包办的党的重要制度。', source: '《关于健全党委制》', year: '1948年' },

  // 《将革命进行到底》(1949)
  { text: '敌人是不会自行消灭的。无论是中国的反动派，或是美国帝国主义在中国的侵略势力，都不会自行退出历史舞台。', source: '《将革命进行到底》', year: '1949年' },

  // 《在中国共产党第七届中央委员会第二次全体会议上的报告》(1949)
  { text: '务必使同志们继续地保持谦虚、谨慎、不骄、不躁的作风，务必使同志们继续地保持艰苦奋斗的作风。', source: '《在中国共产党第七届中央委员会第二次全体会议上的报告》', year: '1949年' },
  { text: '我们不但善于破坏一个旧世界，我们还将善于建设一个新世界。', source: '《在中国共产党第七届中央委员会第二次全体会议上的报告》', year: '1949年' },
  { text: '夺取全国胜利，这只是万里长征走完了第一步。', source: '《在中国共产党第七届中央委员会第二次全体会议上的报告》', year: '1949年' },
  { text: '我们能够学会我们原来不懂的东西。', source: '《在中国共产党第七届中央委员会第二次全体会议上的报告》', year: '1949年' },

  // 《论人民民主专政》(1949)
  { text: '十月革命一声炮响，给我们送来了马克思列宁主义。', source: '《论人民民主专政》', year: '1949年' },
  { text: '我们必须向一切内行的人们（不管什么人）学经济工作。', source: '《论人民民主专政》', year: '1949年' },

  // ===== 第五卷 (1949-1957) =====
  // 《中国人民站起来了》(1949)
  { text: '中国人民从此站起来了。', source: '《中国人民站起来了》', year: '1949年' },

  // 《论十大关系》(1956)
  { text: '我们一定要努力把党内党外、国内国外的一切积极因素，直接的、间接的积极因素，全部调动起来。', source: '《论十大关系》', year: '1956年' },

  // 《关于正确处理人民内部矛盾的问题》(1957)
  { text: '没有正确的政治观点，就等于没有灵魂。', source: '《关于正确处理人民内部矛盾的问题》', year: '1957年' },
  { text: '百花齐放，百家争鸣。', source: '《关于正确处理人民内部矛盾的问题》', year: '1957年' },
  { text: '我们的教育方针，应该使受教育者在德育、智育、体育几方面都得到发展，成为有社会主义觉悟的有文化的劳动者。', source: '《关于正确处理人民内部矛盾的问题》', year: '1957年' },

  // 《在中国共产党全国宣传工作会议上的讲话》(1957)
  { text: '情况是在不断地变化，要使自己的思想适应新的情况，就得学习。', source: '《在中国共产党全国宣传工作会议上的讲话》', year: '1957年' },

  // 其他讲话与题词
  { text: '虚心使人进步，骄傲使人落后。', source: '《中国共产党第八次全国代表大会开幕词》', year: '1956年' },
  { text: '世界是你们的，也是我们的，但是归根结底是你们的。', source: '《在莫斯科会见中国留学生和实习生时的谈话》', year: '1957年' },
  { text: '世界上怕就怕"认真"二字，共产党就最讲认真。', source: '《在莫斯科会见中国留学生和实习生时的谈话》', year: '1957年' },
  { text: '团结紧张，严肃活泼。', source: '为抗日军政大学题词', year: '1937年' },
  { text: '好好学习，天天向上。', source: '题词', year: '1951年' },
  { text: '发展体育运动，增强人民体质。', source: '题词', year: '1952年' },
  { text: '向雷锋同志学习。', source: '题词', year: '1963年' },

  // 和中央社、扫荡报、新民报三记者的谈话 (1939)
  { text: '人不犯我，我不犯人；人若犯我，我必犯人。', source: '《和中央社、扫荡报、新民报三记者的谈话》', year: '1939年' },
  { text: '凡是敌人反对的，我们就要拥护；凡是敌人拥护的，我们就要反对。', source: '《和中央社、扫荡报、新民报三记者的谈话》', year: '1939年' },

  // 其他毛选名句
  { text: '错误常常是正确的先导。', source: '《改造我们的学习》', year: '1941年' },
  { text: '没有文化的军队是愚蠢的军队，而愚蠢的军队是不能战胜敌人的。', source: '《文化工作中的统一战线》', year: '1944年' },
  { text: '一面学习，一面生产，克服困难，敌人丧胆。', source: '为抗大题词', year: '1939年' },
  { text: '中国产生了共产党，这是开天辟地的大事变。', source: '《唯心历史观的破产》', year: '1949年' },

  // ===== 毛泽东诗词名句 =====
  { text: '问苍茫大地，谁主沉浮？', source: '《沁园春·长沙》', year: '1925年' },
  { text: '恰同学少年，风华正茂；书生意气，挥斥方遒。', source: '《沁园春·长沙》', year: '1925年' },
  { text: '人生易老天难老，岁岁重阳。今又重阳，战地黄花分外香。', source: '《采桑子·重阳》', year: '1929年' },
  { text: '赤橙黄绿青蓝紫，谁持彩练当空舞？', source: '《菩萨蛮·大柏地》', year: '1933年' },
  { text: '东方欲晓，莫道君行早。踏遍青山人未老，风景这边独好。', source: '《清平乐·会昌》', year: '1934年' },
  { text: '山，快马加鞭未下鞍。惊回首，离天三尺三。', source: '《十六字令三首》', year: '1935年' },
  { text: '雄关漫道真如铁，而今迈步从头越。', source: '《忆秦娥·娄山关》', year: '1935年' },
  { text: '红军不怕远征难，万水千山只等闲。', source: '《七律·长征》', year: '1935年' },
  { text: '不到长城非好汉，屈指行程二万。', source: '《清平乐·六盘山》', year: '1935年' },
  { text: '横空出世，莽昆仑，阅尽人间春色。', source: '《念奴娇·昆仑》', year: '1935年' },
  { text: '数风流人物，还看今朝。', source: '《沁园春·雪》', year: '1936年' },
  { text: '天翻地覆慨而慷。', source: '《七律·人民解放军占领南京》', year: '1949年' },
  { text: '天若有情天亦老，人间正道是沧桑。', source: '《七律·人民解放军占领南京》', year: '1949年' },
  { text: '宜将剩勇追穷寇，不可沽名学霸王。', source: '《七律·人民解放军占领南京》', year: '1949年' },
  { text: '牢骚太盛防肠断，风物长宜放眼量。', source: '《七律·和柳亚子先生》', year: '1949年' },
  { text: '不管风吹浪打，胜似闲庭信步。', source: '《水调歌头·游泳》', year: '1956年' },
  { text: '寂寞嫦娥舒广袖，万里长空且为忠魂舞。', source: '《蝶恋花·答李淑一》', year: '1957年' },
  { text: '坐地日行八万里，巡天遥看一千河。', source: '《七律二首·送瘟神》', year: '1958年' },
  { text: '春风杨柳万千条，六亿神州尽舜尧。', source: '《七律二首·送瘟神》', year: '1958年' },
  { text: '为有牺牲多壮志，敢教日月换新天。', source: '《七律·到韶山》', year: '1959年' },
  { text: '待到山花烂漫时，她在丛中笑。', source: '《卜算子·咏梅》', year: '1961年' },
  { text: '中华儿女多奇志，不爱红装爱武装。', source: '《七绝·为女民兵题照》', year: '1961年' },
  { text: '天生一个仙人洞，无限风光在险峰。', source: '《七绝·为李进同志题所摄庐山仙人洞照》', year: '1961年' },
  { text: '斑竹一枝千滴泪，红霞万朵百重衣。', source: '《七律·答友人》', year: '1961年' },
  { text: '独有英雄驱虎豹，更无豪杰怕熊罴。', source: '《七律·冬云》', year: '1962年' },
  { text: '一万年太久，只争朝夕。', source: '《满江红·和郭沫若同志》', year: '1963年' },
  { text: '蚂蚁缘槐夸大国，蚍蜉撼树谈何易。', source: '《满江红·和郭沫若同志》', year: '1963年' },
  { text: '四海翻腾云水怒，五洲震荡风雷激。', source: '《满江红·和郭沫若同志》', year: '1963年' },
  { text: '世上无难事，只要肯登攀。', source: '《水调歌头·重上井冈山》', year: '1965年' },
  { text: '可上九天揽月，可下五洋捉鳖。', source: '《水调歌头·重上井冈山》', year: '1965年' },
  { text: '弹指一挥间。', source: '《水调歌头·重上井冈山》', year: '1965年' },
]

import { useWindowSize } from '@vueuse/core'

const { width } = useWindowSize()

const columns = computed(() => {
  if (width.value < 768) return 1
  if (width.value < 1024) return 2
  return 3
})

const cardsPerPage = computed(() => {
  if (width.value < 768) return 6
  if (width.value < 1024) return 6
  return 6
})

const currentPage = ref(0)

const totalPages = computed(() => Math.ceil(quotes.length / cardsPerPage.value))

const currentQuotes = computed(() => {
  const start = currentPage.value * cardsPerPage.value
  return quotes.slice(start, start + cardsPerPage.value)
})

const shuffle = () => {
  const next = (currentPage.value + 1) % totalPages.value
  currentPage.value = next
}

const randomPage = () => {
  let newPage: number
  do {
    newPage = Math.floor(Math.random() * totalPages.value)
  } while (newPage === currentPage.value && totalPages.value > 1)
  currentPage.value = newPage
}
</script>

<template>
  <div class="mao-quotes-page flex flex-col mt-3 flex-1 min-w-0">
    <DetailHeader :title="isEn ? 'Mao Zedong Quotes' : '毛选名句'"></DetailHeader>

    <!-- 控制按钮 -->
    <div class="flex justify-center gap-3 mb-4 flex-wrap">
      <button
        class="px-5 py-2 rounded-full text-body-sm font-medium transition-all duration-300
               bg-gradient-to-r from-red-600 to-amber-600 text-white
               dark:from-red-500 dark:to-amber-500
               hover:from-red-700 hover:to-amber-700 dark:hover:from-red-400 dark:hover:to-amber-400 hover:shadow-lg hover:scale-105
               active:scale-95"
        @click="randomPage"
      >
        {{ isEn ? 'Random Batch' : '随机一句' }}
      </button>
      <button
        class="px-5 py-2 rounded-full text-body-sm font-medium transition-all duration-300
               border border-red-400 text-red-600 bg-white/60 dark:bg-surface-2/60
               dark:border-red-400 dark:text-red-400 backdrop-blur-sm
               hover:bg-red-50 dark:hover:bg-red-900/30 hover:shadow-md hover:scale-105
               active:scale-95"
        @click="shuffle"
      >
        {{ isEn ? 'Next Batch' : '换一批' }}
      </button>
    </div>

    <!-- 卡片网格 -->
    <div class="grid gap-4 min-w-0"
      :class="{
        'grid-cols-1': columns === 1,
        'grid-cols-2': columns === 2,
        'grid-cols-3': columns === 3,
      }"
    >
      <div
        v-for="item in currentQuotes"
        :key="item.text"
        class="group relative flex flex-col justify-between p-6 rounded-2xl
               bg-gradient-to-br from-red-50/80 via-amber-50/60 to-white
               dark:from-red-950/40 dark:via-amber-950/30 dark:to-surface-0
               border border-red-100/60 dark:border-red-900/50 backdrop-blur-sm
               shadow-[0_4px_20px_rgba(180,40,40,0.06)]
               hover:shadow-[0_8px_30px_rgba(180,40,40,0.12)]
               transition-all duration-500 hover:-translate-y-1
               min-h-[200px]"
      >
        <!-- 装饰性顶边 -->
        <div
          class="absolute top-0 left-4 right-4 h-[2px] rounded-full
                 bg-gradient-to-r from-transparent via-red-400/40 to-transparent
                 dark:via-red-300/50 dark:group-hover:via-red-200/70 transition-all duration-500"
        ></div>

        <!-- 左上角装饰 -->
        <div
          class="absolute top-3 left-4 text-4xl font-serif text-red-300/30 dark:text-red-300/50
                 group-hover:text-red-400/40 dark:group-hover:text-red-200/70 transition-colors duration-500 select-none"
        >"</div>

        <!-- 引用正文 -->
        <div class="relative z-10 flex-1 flex items-center justify-center py-6">
          <p
            class="text-body-lg md:text-h3 leading-relaxed tracking-wider text-center
                   text-gray-800 dark:text-ink-900 font-medium break-words"
            style="font-family: 'Noto Serif SC', 'Source Han Serif SC', 'STSong', 'SimSun', 'Songti SC', serif;"
          >
            {{ item.text }}
          </p>
        </div>

        <!-- 底部来源信息 -->
        <div class="relative z-10 flex items-center justify-between text-caption text-gray-400 dark:text-ink-400 mt-2 pt-3 border-t border-red-100/50 dark:border-red-900/60">
          <span class="font-serif italic tracking-wide">{{ item.source }}</span>
          <span class="text-red-300/70 dark:text-red-300/90 font-medium">{{ item.year }}</span>
        </div>
      </div>
    </div>

    <!-- 页码指示器 -->
    <div class="flex justify-center items-center gap-2 mt-4 flex-wrap max-w-full overflow-hidden px-4">
      <div
        v-for="i in totalPages"
        :key="i"
        class="flex-shrink-0 w-2 h-2 rounded-full transition-all duration-300 cursor-pointer"
          :class="i - 1 === currentPage
          ? 'bg-red-500 dark:bg-red-400 w-6'
          : 'bg-red-200 dark:bg-red-700/70 hover:bg-red-300 dark:hover:bg-red-500'"
        @click="currentPage = i - 1"
      ></div>
    </div>

    <div class="text-center text-caption text-gray-400 dark:text-ink-400 mt-3">
      {{ isEn ? `${quotes.length} classic Chinese quotes from Selected Works of Mao Zedong (Vol. 1–5) & Poetry` : `共收录 ${quotes.length} 条毛选名句，涵盖《毛泽东选集》五卷本全部重要篇目及毛泽东诗词` }}
    </div>

    <!-- 使用说明 -->
    <ToolDetail :title="isEn ? 'Instructions' : '使用说明'">
      <el-text>
        {{ isEn
          ? 'A collection of classic quotes from Selected Works of Mao Zedong (Vol. 1–5) and Mao Zedong Poetry, preserved in original Chinese text. Supports random selection and batch browsing for reading, study, and reference.'
          : '毛选名句卡片，全面收录《毛泽东选集》全部五卷本经典语录及毛泽东诗词名句，涵盖革命实践、辩证思维、军事战略、群众路线、党的建设、人生哲理等领域。支持随机推荐和批量切换，适合日常励志、学习思考、写作引用和朋友圈分享。所有引用均出自《毛泽东选集》（人民出版社）及《毛泽东诗词集》，保留原文表述。' }}
      </el-text>
    </ToolDetail>
  </div>
</template>

<style scoped>
@media (max-width: 640px) {
  .text-body-lg {
    font-size: 1rem;
  }
}
</style>
