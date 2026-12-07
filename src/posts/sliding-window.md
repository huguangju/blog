---
title: 滑动窗口算法及应用
date: 2023-04-08
category:
  - 算法
tag:
  - 滑动窗口
  - 双指针
---

## 算法简介

滑动窗口算法（Sliding Window Algorithm）用于解决数组或字符串上的子区间问题。它维护一个大小可变的窗口，左右两端沿同一方向向前移动（一端固定，另一端滑动），直到处理完整个数据。

常见的问题有最大子数组和、最小子数组和、最长连续递增子序列等，时间复杂度通常为 O(n)。

<!-- more -->

## [滑动窗口的平均值](https://leetcode.cn/problems/qIsx9U/description/)

给定一个整数数据流和一个窗口大小，根据该滑动窗口的大小，计算滑动窗口里所有数字的平均值。

实现 MovingAverage 类：

- `MovingAverage(size: number)` 用窗口大小 `size` 初始化对象。
- `next(val: number): number` 成员函数 `next` 每次调用的时候都会往滑动窗口增加一个整数，请计算并返回数据流中最后 size 个值的移动平均值，即滑动窗口里所有数字的平均值。

### 思路

- 用一个队列存窗口内的元素，用一个变量记录它们的和。
- 调用 `next` 时，把新元素加入队列并更新总和。
- 队列长度超过窗口大小时，弹出队首元素，同时从总和中减去它。
- 最后返回总和除以队列长度。

### 实现

```javascript
class MovingAverage {
  // 初始化队列、队列长度和当前和
  constructor(size) {
    this.size = size;
    this.queue = [];
    this.sum = 0;
  }

  next(val) {
    // 如果队列长度等于规定长度，则弹出队列头部元素，同时减去该元素的值
    if (this.queue.length === this.size) {
      this.sum -= this.queue.shift();
    }
    // 将新的元素加入队列尾部，并加上该元素的值
    this.queue.push(val);
    this.sum += val;
    // 返回队列中所有元素的平均值
    return this.sum / this.queue.length;
  }
}
```

示例：

```js
const movingAverage = new MovingAverage(3); // 声明了窗口的长度为 3
movingAverage.next(1); // 返回 1.0 = 1 / 1
movingAverage.next(10); // 返回 5.5 = (1 + 10) / 2
movingAverage.next(3); // 返回 4.66667 = (1 + 10 + 3) / 3
movingAverage.next(5); // 返回 6.0 = (10 + 3 + 5) / 3
```

## [最长重复子数组](https://leetcode.cn/problems/maximum-length-of-repeated-subarray/)

给两个整数数组 `nums1` 和 `nums2` ，返回 `两个数组中公共的 、长度最长的子数组的长度`。

### 思路

- 枚举 nums1 和 nums2 所有的对齐方式。
- 第一类为 A 不变，B 的首元素与 A 中的某个元素对齐；
- 第二类为 B 不变，A 的首元素与 B 中的某个元素对齐。
- 对于每一种对齐方式，计算它们相对位置相同的重复子数组即可。

### 实现

```javascript
// 查找两个数组中的最长重复子数组
function findLength(nums1, nums2) {
  let len1 = nums1.length;
  let len2 = nums2.length;
  let maxLength = 0;
  // 遍历 nums1，计算以该位置开始的最长重复子数组的长度
  for (let i = 0; i < len1; i++) {
    let len = Math.min(len2, len1 - i);
    let currentLength = this.getMaxLength(nums1, nums2, i, 0, len);
    maxLength = Math.max(maxLength, currentLength);
  }
  // 遍历 nums2，计算以该位置开始的最长重复子数组的长度
  for (let i = 0; i < len2; i++) {
    let len = Math.min(len1, len2 - i);
    let currentLength = this.getMaxLength(nums1, nums2, 0, i, len);
    maxLength = Math.max(maxLength, currentLength);
  }
  return maxLength;
}

// 计算以 add1 和 add2 为起点，长度为 len 的最长重复子数组的长度
function getMaxLength(nums1, nums2, add1, add2, len) {
  let maxLength = 0;
  let currentLength = 0;
  for (let i = 0; i < len; i++) {
    // 如果 nums1 和 nums2 数组中当前位置的元素相等，则更新 currentLength 和 maxLength 的值
    if (nums1[add1 + i] == nums2[add2 + i]) {
      currentLength++;
    } else {
      currentLength = 0;
    }
    maxLength = Math.max(maxLength, currentLength);
  }
  return maxLength;
}
```

## [无重复字符的最长子串](https://leetcode.cn/problems/longest-substring-without-repeating-characters/)

给定一个字符串 `s` ，找出其中不含有重复字符的 **最长子串** 的长度。

### 思路

- 用两个指针表示子串（或窗口）的左右边界：左指针标记起点，右指针标记终点。
- 每一步先把左指针右移一格，枚举下一个字符作为起点，再尽量向右移动右指针，同时保证区间内没有重复字符。移动结束后，这个子串就是以左指针开始的、不含重复字符的最长子串，记下它的长度。
- 枚举结束后，取记录过的最大长度作为答案。

### 实现

```javascript
function lengthOfLongestSubstring (s) {
  const occ = new Set();
  const n = s.length;
  // 右指针，初始值为 -1，相当于我们在字符串的左边界的左侧，还没有开始移动
  let rk = -1, ans = 0;
  for (let i = 0; i < n; ++i) {
    if (i != 0) {
      // 左指针向右移动一格，移除一个字符
      occ.delete(s.charAt(i - 1));
    }
    // 右指针 rk 没有到达字符串末尾并，且当前字符 s.charAt(rk + 1) 没有出现过
    while (rk + 1 < n && !occ.has(s.charAt(rk + 1))) {
      // 不断地移动右指针
      occ.add(s.charAt(rk + 1));
      ++rk;
    }
    // 第 i 到 rk 个字符是一个极长的无重复字符子串
    ans = Math.max(ans, rk - i + 1);
  }
  return ans;
};
```

:::warning 为什么用 chartAt 而不用数组下标方式获取字符呢？
`s.charAt(i - 1)` 和 `s[i - 1]` 都能取出字符串 `s` 中下标为 `i - 1` 的字符，但实现上有差别。

- `s.charAt(i - 1)`：`charAt` 是字符串对象的方法，返回指定位置的字符；位置超出范围时返回空字符串。

- `s[i - 1]`：如果指定位置超出了字符串的范围，返回 `undefined`。

如果确定输入合法，用 `s[i - 1]` 也可以，可能还稍快一些。不过为了代码的健壮性，建议用 `charAt`。
:::

## 参考

- [滑动窗口详解 - 力扣](https://leetcode.cn/circle/article/9gcJBk/)
- [无重复字符的最长子串 - 解题思路](https://leetcode.cn/problems/longest-substring-without-repeating-characters/solutions/227999/wu-zhong-fu-zi-fu-de-zui-chang-zi-chuan-by-leetc-2/?languageTags=javascript)
